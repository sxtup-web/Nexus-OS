import { Router, Request, Response } from 'express';
import { prisma } from '../db/client';
import { executionQueue } from '../queue';
import { checkServicesStatus, wakeUpServices, sleepServices } from '../engine/dockerManager';
import axios from 'axios';
import fs from 'fs';
import path from 'path';
import { validateBrief } from '../application/mission/briefValidator';
import { buildExecutionPlan } from '../application/mission/briefEnricher';
import { IntentResponseDto, ConversationalParseResult } from './dto/IntentResponseDto';
import { v4 as uuidv4 } from 'uuid';
import { Mission } from '../domain/mission/Mission';
import { PrismaMissionRepository } from '../infrastructure/database/PrismaMissionRepository';
import { MissionService } from '../application/mission/MissionService';
import { MissionExecutionDto } from './dto/MissionExecutionDto';


const missionRepo = new PrismaMissionRepository();
const missionService = new MissionService(missionRepo);

const router = Router();

const BRAIN_URL = process.env.BRAIN_URL || 'http://brain:8002';
const SHARED_DIR = process.env.SHARED_DIR || path.join(__dirname, '../../../../shared');

let limits: any = {
  minDurationLimits: { ge: 15, le: 60, default: 30 },
  maxDurationLimits: { ge: 20, le: 180, default: 60 }
};
try {
  limits = JSON.parse(fs.readFileSync(path.join(SHARED_DIR, 'limits.json'), 'utf8'));
} catch (e) {
  console.warn('Could not read shared limits.json, using defaults.');
}

// ─── Chat / Intent Parsing ─────────────────────────────────────────────────────

/**
 * POST /api/chat/intent
 * Hito 1: Intent Parsing.
 * Receives a raw natural language string from the Editor, calls Brain /parse-intent,
 * applies the Confidence Matrix, and returns a structured Mission Brief or a
 * clarification request. Never touches queue or DB.
 *
 * Body: { intent: string }
 * Response: { status: "ready"|"clarify", confidence: number, brief?: object, clarification_msg?: string }
 */
router.post('/chat/intent', async (req: Request, res: Response) => {
  const { intent } = req.body;

  // Guard: never call LLM with an empty string
  if (!intent || typeof intent !== 'string' || intent.trim().length < 3) {
    res.status(400).json({
      parse_result: 'needs_clarification',
      confidence: 0,
      clarification_msg: 'Por favor, escribe lo que necesitas (mínimo 3 caracteres).',
    });
    return;
  }

  try {
    const t0 = Date.now();

    const brainResponse = await axios.post(
      `${BRAIN_URL}/parse-intent`,
      { intent: intent.trim() },
      { timeout: 130_000 } // 130s — Brain OLLAMA_TIMEOUT is 120s; cold model load can take ~90s
    );

    const data = brainResponse.data;
    const latencyMs = Date.now() - t0;

    // Apply Confidence Matrix (documented in docs/capabilities/create-mission.md)
    // > 85  → ready (Nexus Decides)
    // 50-85 → ready but marks uncertain fields (Nexus Proposes)
    // < 50  → clarify (Nexus Asks)
    const confidence: number = data.confidence ?? 0;
    let parse_result: ConversationalParseResult = confidence >= 50 ? 'understood' : 'needs_clarification';
    let validBrief: any = undefined;
    let execPlan: any = undefined;

    if (parse_result === 'understood' && data.brief) {
      try {
        validBrief = validateBrief(data.brief);
        execPlan = buildExecutionPlan(validBrief);
      } catch (err) {
        console.warn('Brief validation failed:', err);
        parse_result = 'needs_clarification';
        data.clarification_msg = 'Hubo un problema procesando tu solicitud. Por favor, sé más específico o configura la misión manualmente.';
      }
    }

    const responseDto: IntentResponseDto = {
      parse_result,
      confidence,
      action_required: confidence >= 50 && confidence < 85 ? 'review_fields' : null,
      brief: validBrief,
      execution_plan: execPlan,
      clarification_msg: parse_result === 'needs_clarification' ? data.clarification_msg : undefined,
      _meta: {
        brain_latency_sec: data.latency_sec,
        node_latency_ms: latencyMs,
      },
    };

    res.json(responseDto);

  } catch (error: any) {
    // Brain is down → HTTP 503 + fallback instruction (Spec: §7 Edge Cases)
    if (error.code === 'ECONNREFUSED' || error.code === 'ECONNABORTED' || error.response?.status >= 500) {
      res.status(503).json({
        parse_result: 'error',
        error: 'brain_unavailable',
        clarification_msg: 'El motor de análisis no está disponible ahora mismo. Puedes configurar la misión manualmente.',
      });
      return;
    }

    console.error('[/api/chat/intent] Unexpected error:', error.message);
    res.status(500).json({ parse_result: 'error', error: error.message });
  }
});



/**
 * POST /api/missions
 * Canonical endpoint to create a new mission.
 */
router.post('/missions', async (req: Request, res: Response) => {
  try {
    const { projectId, brief, executionPlan, conversationId } = req.body;

    if (!projectId || !brief || !executionPlan) {
      res.status(400).json({ error: 'Missing projectId, brief, or executionPlan' });
      return;
    }

    let validBrief;
    try {
      validBrief = validateBrief(brief);
    } catch (e: any) {
      res.status(400).json({ error: 'Invalid mission brief', details: e.errors || e.message });
      return;
    }

    const { mission, jobId } = await missionService.createMission(projectId, validBrief, executionPlan);

    if (conversationId) {
      await prisma.mission.update({
        where: { id: mission.id },
        data: { conversationId }
      });
    }

    res.status(201).json({ 
      mission: {
        id: mission.id,
        projectId: mission.projectId,
        status: mission.status,
        conversationId: conversationId || null,
      },
      jobId, 
      message: 'Mission created and execution enqueued' 
    });
  } catch (error: any) {
    console.error('Error creating mission:', error);
    res.status(500).json({ error: error.message });
  }
});

/**
 * POST /api/executions
 * @deprecated Use /api/missions instead. Kept for backward compatibility.
 */
router.post('/executions', async (req: Request, res: Response) => {
  try {
    const { projectId, brief, executionPlan } = req.body;

    if (!projectId || !brief || !executionPlan) {
      res.status(400).json({ error: 'Missing projectId, brief, or executionPlan' });
      return;
    }

    const { mission, jobId } = await missionService.createMission(projectId, brief, executionPlan);

    // Legacy response format
    res.status(201).json({ 
      execution: {
        id: mission.id,
        projectId: mission.projectId,
        status: mission.status,
        stage: 'INIT',
        niche: (brief as any).niche
      },
      jobId, 
      message: 'Execution created and job enqueued' 
    });
  } catch (error: any) {
    console.error('Error creating execution:', error);
    res.status(500).json({ error: error.message });
  }
});

/**
 * POST /api/missions/:id/retry
 * Retries a failed mission.
 */
router.post('/missions/:id/retry', async (req: Request, res: Response) => {
  try {
    const { mission, jobId } = await missionService.retryMission(req.params.id as string);

    res.status(201).json({ 
      mission: {
        id: mission.id,
        projectId: mission.projectId,
        status: mission.status,
      },
      jobId, 
      message: 'Mission retry initiated' 
    });
  } catch (error: any) {
    console.error('Error retrying mission:', error);
    res.status(500).json({ error: error.message });
  }
});

/**
 * GET /api/executions
 * List all executions, optionally filtered by projectId.
 * Query: ?projectId=xxx
 */
router.get('/executions', async (req: Request, res: Response) => {
  try {
    const { projectId } = req.query;
    const where = projectId ? { projectId: projectId as string } : {};

    const missions = await prisma.mission.findMany({
      where,
      include: { 
        executions: {
          include: { clips: true },
          orderBy: { createdAt: 'desc' }
        } 
      },
      orderBy: { createdAt: 'desc' },
    });

    // Map to old Execution structure for frontend compatibility
    const formatted = missions.map(m => {
      // Find the active execution or the latest one
      const activeExec = m.executions.find(e => e.id === m.activeExecutionId) || m.executions[0];
      return {
        id: m.id,
        projectId: m.projectId,
        status: m.status, // Mission status
        stage: activeExec?.stage || 'INIT',
        niche: m.missionBrief ? (m.missionBrief as any).niche : undefined,
        createdAt: m.createdAt,
        clips: activeExec?.clips || [],
      };
    });

    res.json(formatted);
  } catch (error: any) {
    console.error('Error listing executions:', error);
    res.status(500).json({ error: error.message });
  }
});

/**
 * GET /api/executions/:id
 * Get a single execution with its clips.
 */
router.get('/executions/:id', async (req: Request, res: Response) => {
  try {
    const mission = await prisma.mission.findUnique({
      where: { id: req.params.id as string },
      include: { executions: { include: { clips: true }, orderBy: { createdAt: 'desc' } } },
    });

    if (!mission) {
      res.status(404).json({ error: 'Execution not found' });
      return;
    }

    const activeExec = mission.executions.find(e => e.id === mission.activeExecutionId) || mission.executions[0];
    const formatted = {
      id: mission.id,
      projectId: mission.projectId,
      status: mission.status,
      stage: activeExec?.stage || 'INIT',
      niche: mission.missionBrief ? (mission.missionBrief as any).niche : undefined,
      createdAt: mission.createdAt,
      clips: activeExec?.clips || [],
      missionBrief: mission.missionBrief,
      executionPlan: mission.executionPlan,
      logs: activeExec?.logs || null,
      checkpoint: activeExec?.checkpoint || null
    };

    res.json(formatted);
  } catch (error: any) {
    console.error('Error fetching execution:', error);
    res.status(500).json({ error: error.message });
  }
});

import { TelemetryService } from '../telemetry/index.js';

/**
 * GET /api/workflows/:id/events
 * Server-Sent Events (SSE) endpoint for live telemetry.
 */
router.get('/workflows/:id/events', async (req: Request, res: Response) => {
  const executionId = req.params.id as string;

  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders();

  // Send an initial SNAPSHOT event
  try {
    const mission = await prisma.mission.findUnique({
      where: { id: executionId },
      include: { executions: { include: { clips: { orderBy: { clipIndex: 'asc' } } } } },
    });
    const execution = mission?.executions.find(e => e.id === mission.activeExecutionId) || mission?.executions[0];

    const historicalMetrics = await TelemetryService.getStageMetrics();

    if (execution) {
      const snapshotEvent = {
        type: 'SNAPSHOT',
        version: 'v1',
        timestamp: new Date().toISOString(),
        workflowId: executionId,
        stage: execution.stage,
        data: {
          execution,
          historicalMetrics
        }
      };
      res.write(`data: ${JSON.stringify(snapshotEvent)}\n\n`);
    }
  } catch (err) {
    console.error(`[SSE] Error sending snapshot for ${executionId}:`, err);
  }

  // Subscribe to live events
  const unsubscribe = TelemetryService.subscribe(executionId, (event) => {
    res.write(`data: ${JSON.stringify(event)}\n\n`);
  });

  req.on('close', () => {
    console.log(`[SSE] Client disconnected from workflow ${executionId}`);
    unsubscribe();
  });
});


// ─── Clips ────────────────────────────────────────────────────────────────────

/**
 * GET /api/clips
 * List all clips, optionally filtered by executionId or status.
 * Query: ?executionId=xxx&status=PENDING
 */
router.get('/clips', async (req: Request, res: Response) => {
  try {
    const { executionId, status } = req.query;
    const where: any = {};
    if (executionId) {
      where.OR = [
        { executionId: executionId as string },
        { execution: { missionId: executionId as string } }
      ];
    }
    if (status) where.status = status as string;

    const clips = await prisma.clip.findMany({
      where,
      include: { execution: true },
      orderBy: { createdAt: 'desc' },
    });

    res.json(clips);
  } catch (error: any) {
    console.error('Error listing clips:', error);
    res.status(500).json({ error: error.message });
  }
});

/**
 * PATCH /api/clips/:id/approve
 * Approve a clip for publishing.
 */
router.patch('/clips/:id/approve', async (req: Request, res: Response) => {
  try {
    const clip = await prisma.clip.update({
      where: { id: req.params.id as string },
      data: { status: 'APPROVED' },
    });
    res.json(clip);
  } catch (error: any) {
    console.error('Error approving clip:', error);
    res.status(500).json({ error: error.message });
  }
});

/**
 * PATCH /api/clips/:id/reject
 * Reject a clip.
 */
router.patch('/clips/:id/reject', async (req: Request, res: Response) => {
  try {
    const clip = await prisma.clip.update({
      where: { id: req.params.id as string },
      data: { status: 'REJECTED' },
    });
    res.json(clip);
  } catch (error: any) {
    console.error('Error rejecting clip:', error);
    res.status(500).json({ error: error.message });
  }
});

// ─── Job Status ───────────────────────────────────────────────────────────────

/**
 * GET /api/jobs/:jobId
 * Get BullMQ job status and progress.
 */
router.get('/jobs/:jobId', async (req: Request, res: Response) => {
  try {
    const job = await executionQueue.getJob(req.params.jobId as string);

    if (!job) {
      res.status(404).json({ error: 'Job not found' });
      return;
    }

    const state = await job.getState();
    res.json({
      id: job.id,
      state,
      progress: job.progress,
      data: job.data,
      failedReason: job.failedReason,
      finishedOn: job.finishedOn,
      processedOn: job.processedOn,
    });
  } catch (error: any) {
    console.error('Error fetching job status:', error);
    res.status(500).json({ error: error.message });
  }
});

// ─── Projects ──────────────────────────────────────────────────────────────────

/**
 * GET /api/projects
 */
router.get('/projects', async (_req: Request, res: Response) => {
  try {
    const projects = await prisma.project.findMany({
      include: { missions: { select: { id: true, status: true, createdAt: true } } },
      orderBy: { createdAt: 'desc' },
    });
    
    const formatted = projects.map(p => {
      const { missions, ...rest } = p;
      return {
        ...rest,
        executions: missions // Map for frontend compatibility
      };
    });
    res.json(formatted);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

/**
 * POST /api/projects
 */
router.post('/projects', async (req: Request, res: Response) => {
  try {
    const { name, workspaceId } = req.body;
    if (!name || !workspaceId) {
      res.status(400).json({ error: 'name and workspaceId are required' });
      return;
    }
    const project = await prisma.project.create({ data: { name, workspaceId } });
    res.status(201).json(project);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

/**
 * DELETE /api/projects/:id
 */
router.delete('/projects/:id', async (req: Request, res: Response) => {
  try {
    await prisma.project.delete({ where: { id: req.params.id as string } });
    res.json({ success: true });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// ─── Workspaces ────────────────────────────────────────────────────────────────

/**
 * GET /api/workspaces
 */
router.get('/workspaces', async (_req: Request, res: Response) => {
  try {
    const workspaces = await prisma.workspace.findMany({
      include: { projects: true },
      orderBy: { createdAt: 'desc' },
    });
    res.json(workspaces);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

/**
 * POST /api/workspaces
 */
router.post('/workspaces', async (req: Request, res: Response) => {
  try {
    const { name } = req.body;
    if (!name) {
      res.status(400).json({ error: 'name is required' });
      return;
    }
    const workspace = await prisma.workspace.create({ data: { name } });
    res.status(201).json(workspace);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

/**
 * DELETE /api/workspaces/:id
 */
router.delete('/workspaces/:id', async (req: Request, res: Response) => {
  try {
    await prisma.workspace.delete({ where: { id: req.params.id as string } });
    res.json({ success: true });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// ─── Docker Service Status ────────────────────────────────────────────────────

/**
 * GET /api/services/status
 */
router.get('/services/status', async (_req: Request, res: Response) => {
  try {
    const status = await checkServicesStatus();
    res.json(status);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// ─── Workflow Templates ───────────────────────────────────────────────────────

/**
 * GET /api/templates
 */
router.get('/templates', async (_req: Request, res: Response) => {
  try {
    const templates = await prisma.workflowTemplate.findMany({
      orderBy: { createdAt: 'desc' },
    });
    res.json(templates);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

/**
 * POST /api/templates
 */
router.post('/templates', async (req: Request, res: Response) => {
  try {
    const { name, config } = req.body;
    if (!name || !config) {
      res.status(400).json({ error: 'name and config are required' });
      return;
    }
    const template = await prisma.workflowTemplate.create({ data: { name, config } });
    res.status(201).json(template);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

/**
 * DELETE /api/templates/:id
 */
router.delete('/templates/:id', async (req: Request, res: Response) => {
  try {
    await prisma.workflowTemplate.delete({ where: { id: req.params.id as string } });
    res.json({ success: true });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

/**
 * POST /api/services/wake
 */
router.post('/services/wake', async (_req: Request, res: Response) => {
  try {
    await wakeUpServices();
    const status = await checkServicesStatus();
    res.json({ message: 'Services woken up', status });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

/**
 * POST /api/services/sleep
 */
router.post('/services/sleep', async (_req: Request, res: Response) => {
  try {
    await sleepServices();
    const status = await checkServicesStatus();
    res.json({ message: 'Services put to sleep', status });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// ─── System & Insights ────────────────────────────────────────────────────────

import { exec } from 'child_process';

/**
 * GET /api/system/dashboard
 */
router.get('/system/dashboard', async (_req: Request, res: Response) => {
  try {
    const status = await checkServicesStatus();
    
    // Calculate clips produced today and this week
    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const startOfWeek = new Date(startOfToday);
    startOfWeek.setDate(startOfWeek.getDate() - startOfWeek.getDay()); // Sunday

    const todayClips = await prisma.clip.count({ where: { createdAt: { gte: startOfToday } } });
    const weekClips = await prisma.clip.count({ where: { createdAt: { gte: startOfWeek } } });

    // Disk usage of SHARED_DIR
    const sharedDir = process.env.SHARED_DIR || path.resolve(__dirname, '../../../shared');
    let diskUsage = 'Unknown';
    try {
      diskUsage = await new Promise((resolve) => {
        exec(`du -sh "${sharedDir}"`, (err, stdout) => {
          if (err || !stdout) resolve('0B');
          else resolve(stdout.split('\t')[0]);
        });
      });
    } catch (e) {
      // Ignore
    }

    res.json({ status, todayClips, weekClips, diskUsage });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

/**
 * GET /api/system/insights
 */
router.get('/system/insights', async (_req: Request, res: Response) => {
  try {
    const missions = await prisma.mission.findMany({
      include: { executions: { include: { clips: { select: { viralScore: true } } } } },
      where: { status: 'COMPLETED' },
    });

    const nicheStats: Record<string, { totalScore: number, count: number }> = {};
    
    missions.forEach(m => {
      const brief: any = m.missionBrief;
      const niche = brief?.niche;
      if (!niche) return;

      if (!nicheStats[niche]) nicheStats[niche] = { totalScore: 0, count: 0 };
      
      m.executions.forEach(ex => {
        ex.clips.forEach(c => {
          if (c.viralScore != null) {
            nicheStats[niche].totalScore += c.viralScore;
            nicheStats[niche].count += 1;
          }
        });
      });
    });
    
    const results = Object.keys(nicheStats).map(niche => ({
      niche,
      avgScore: nicheStats[niche].count > 0 ? nicheStats[niche].totalScore / nicheStats[niche].count : 0,
      clipsCount: nicheStats[niche].count
    }));

    res.json(results);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// ─── App Config ───────────────────────────────────────────────────────────────

import { promisify } from 'util';
const readdir = promisify(fs.readdir);
const stat = promisify(fs.stat);
const unlink = promisify(fs.unlink);

/**
 * GET /api/config
 * Returns the singleton AppConfig row (creates it with defaults if missing).
 */
router.get('/config', async (_req: Request, res: Response) => {
  try {
    const config = await prisma.appConfig.upsert({
      where: { id: 'singleton' },
      create: {},
      update: {},
    });
    res.json(config);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

/**
 * PUT /api/config
 * Update Ollama URL/model and/or cleanup days.
 * Body: { ollamaUrl?, ollamaModel?, cleanupDays? }
 */
router.put('/config', async (req: Request, res: Response) => {
  try {
    const { ollamaUrl, ollamaModel, cleanupDays } = req.body;
    const data: Record<string, any> = {};
    if (ollamaUrl   !== undefined) data.ollamaUrl   = ollamaUrl;
    if (ollamaModel !== undefined) data.ollamaModel = ollamaModel;
    if (cleanupDays !== undefined) data.cleanupDays = Number(cleanupDays);

    const config = await prisma.appConfig.upsert({
      where: { id: 'singleton' },
      create: data,
      update: data,
    });
    res.json(config);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

/**
 * POST /api/system/cleanup
 * Deletes files in /shared older than cleanupDays (recursive, flat dirs).
 */
router.post('/system/cleanup', async (_req: Request, res: Response) => {
  try {
    const config = await prisma.appConfig.upsert({
      where: { id: 'singleton' },
      create: {},
      update: {},
    });

    const sharedDir = process.env.SHARED_DIR || path.resolve(__dirname, '../../../shared');
    const cutoffMs  = config.cleanupDays * 24 * 60 * 60 * 1000;
    const now       = Date.now();
    let   deleted   = 0;

    async function cleanDir(dir: string) {
      let entries: string[];
      try {
        entries = await readdir(dir);
      } catch {
        return; // dir may not exist yet
      }
      for (const entry of entries) {
        const fullPath = `${dir}/${entry}`;
        const info = await stat(fullPath).catch(() => null);
        if (!info) continue;
        if (info.isDirectory()) {
          await cleanDir(fullPath);
        } else if (now - info.mtimeMs > cutoffMs) {
          await unlink(fullPath).catch(() => null);
          deleted++;
        }
      }
    }

    // 1. Delete Missions from DB (cascade deletes Executions and Clips)
    const cutoffDate = new Date(now - cutoffMs);
    const dbDeleted = await prisma.mission.deleteMany({
      where: {
        createdAt: {
          lt: cutoffDate
        }
      }
    });

    // 2. Delete actual files from disk
    await cleanDir(sharedDir);
    
    res.json({ deletedFiles: deleted, deletedExecutions: dbDeleted.count, cleanupDays: config.cleanupDays, sharedDir });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// ─── Conversations ───────────────────────────────────────────────────────────

/**
 * GET /api/projects/:projectId/conversations
 */
router.get('/projects/:projectId/conversations', async (req: Request, res: Response) => {
  try {
    const conversations = await prisma.conversation.findMany({
      where: { projectId: req.params.projectId as string },
      orderBy: { updatedAt: 'desc' },
      include: {
        messages: {
          orderBy: { createdAt: 'desc' },
          take: 1
        }
      }
    });
    res.json(conversations);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

/**
 * POST /api/projects/:projectId/conversations
 */
router.post('/projects/:projectId/conversations', async (req: Request, res: Response) => {
  console.log("Conversation endpoint reached. projectId:", req.params.projectId as string);
  try {
    const { title } = req.body;
    const conversation = await prisma.conversation.create({
      data: {
        projectId: req.params.projectId as string,
        title: title || 'Nueva Conversación',
      }
    });
    res.status(201).json(conversation);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

/**
 * GET /api/conversations/:id
 */
router.get('/conversations/:id', async (req: Request, res: Response) => {
  try {
    const conversation = await prisma.conversation.findUnique({
      where: { id: req.params.id as string },
      include: {
        messages: { orderBy: { createdAt: 'asc' } },
        missions: { orderBy: { createdAt: 'desc' } }
      }
    });
    if (!conversation) {
      res.status(404).json({ error: 'Conversation not found' });
      return;
    }
    res.json(conversation);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

/**
 * GET /api/conversations/:id/messages
 */
router.get('/conversations/:id/messages', async (req: Request, res: Response) => {
  try {
    const messages = await prisma.chatMessage.findMany({
      where: { conversationId: req.params.id as string },
      orderBy: { createdAt: 'asc' }
    });
    res.json(messages);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

/**
 * POST /api/conversations/:id/messages
 */
router.post('/conversations/:id/messages', async (req: Request, res: Response) => {
  try {
    const { sender, content } = req.body;
    if (!sender || !content) {
      res.status(400).json({ error: 'sender and content are required' });
      return;
    }
    
    const message = await prisma.chatMessage.create({
      data: {
        conversationId: req.params.id as string,
        sender,
        content
      }
    });
    
    await prisma.conversation.update({
      where: { id: req.params.id as string },
      data: { updatedAt: new Date() }
    });
    
    res.status(201).json(message);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

/**
 * GET /api/missions/:id/events
 * Server-Sent Events (SSE) endpoint for real-time mission progress.
 */
router.get('/missions/:id/events', async (req: Request, res: Response) => {
  console.log("[SSE] Cliente conectado:", req.params.id);
  const missionId = req.params.id as string;

  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders();

  console.log(`[SSE] A punto de hacer res.write() inicial para: ${missionId}`);
  res.write(`data: ${JSON.stringify({ type: 'CONNECTED', message: 'SSE Connection Established' })}\n\n`);

  const unsubscribe = TelemetryService.subscribe(missionId, (event) => {
    console.log(`[SSE] A punto de hacer res.write() evento ${event.type} para: ${missionId}`);
    res.write(`data: ${JSON.stringify(event)}\n\n`);
  });

  req.on('close', () => {
    console.log(`[SSE] req.on('close') disparado. Conexión cerrada para: ${missionId}`);
    unsubscribe();
    res.end();
  });
});

export default router;
