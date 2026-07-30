import { Worker, Job } from 'bullmq';
import IORedis from 'ioredis';
import dotenv from 'dotenv';
import { wakeUpServices } from '../engine/dockerManager.js';
import { prisma } from '../db/client.js';
import { PrismaMissionRepository } from '../infrastructure/database/PrismaMissionRepository.js';
import { MissionService } from '../application/mission/MissionService.js';
import axios from 'axios';

const missionRepo = new PrismaMissionRepository();
const missionService = new MissionService(missionRepo);
import axiosRetry from 'axios-retry';
import { TelemetryService } from '../telemetry/index.js';

dotenv.config();

axiosRetry(axios, { 
  retries: 5, 
  retryDelay: axiosRetry.exponentialDelay,
  retryCondition: (error) => {
    return axiosRetry.isNetworkOrIdempotentRequestError(error) || error.code === 'ECONNREFUSED';
  }
});

const redisHost = process.env.REDIS_HOST || '127.0.0.1';
const redisPort = parseInt(process.env.REDIS_PORT || '6379');
const connection = new IORedis({ host: redisHost, port: redisPort, maxRetriesPerRequest: null });

const WORKER_URL = 'http://worker:8000';
const PREP_URL   = 'http://prep:8001';
const BRAIN_URL  = 'http://brain:8002';

// Standard Workflow Stages
const STAGES = ['INIT', 'DOWNLOAD', 'CLIPPING', 'PREP', 'BRAIN', 'COMPLETE'];

function stageGTE(current: string | null, target: string): boolean {
  const ci = STAGES.indexOf(current ?? 'INIT');
  const ti = STAGES.indexOf(target);
  return ci >= ti;
}

async function setStage(executionId: string, stage: string, extra?: Record<string, any>) {
  await prisma.execution.update({
    where: { id: executionId },
    data: { stage, ...extra },
  });
  
  await TelemetryService.publishEvent(executionId, {
    type: 'STAGE_CHANGE',
    stage,
    message: `Transitioned to stage: ${stage}`
  });
}

async function logMsg(executionId: string, message: string, level: 'INFO'|'WARN'|'ERROR' = 'INFO') {
  console.log(`[${executionId}] [${level}] ${message}`);
  await TelemetryService.publishEvent(executionId, {
    type: 'LOG_MESSAGE',
    message,
    level
  });
}

async function processJob(job: Job) {
  const { type, data, executionId } = job.data;
  await logMsg(executionId, `Starting job ${job.id}`);

  await wakeUpServices();

  try {
    const t0_job = Date.now();
    if (type === 'PROCESS_VIDEO') {
      const dto = data;
      const url = dto.brief.url;
      const niche = dto.brief.niche;
      
      const metrics: any = { totalTimeMs: 0, stages: {} };

      const execution = await prisma.execution.findUniqueOrThrow({
        where: { id: executionId },
        include: { clips: { orderBy: { clipIndex: 'asc' } } },
      });

      const checkpoint = (execution.checkpoint ?? {}) as any;

      if (execution.status !== 'RUNNING') {
        await missionService.updateExecutionStatus(executionId, 'RUNNING');
      }

      // ── PHASE 1 — DOWNLOAD ─────────────────────────────────────────────────
      let videoPath: string;
      if (stageGTE(execution.stage, 'DOWNLOAD') && checkpoint.videoPath) {
        videoPath = checkpoint.videoPath;
        if (checkpoint.metrics) Object.assign(metrics, checkpoint.metrics);
        await logMsg(executionId, `Skipping download, using ${videoPath}`);
      } else {
        await setStage(executionId, 'DOWNLOAD');
        await logMsg(executionId, `Downloading video...`);
        const t_start_download = Date.now();
        const downloadRes = await axios.post(`${WORKER_URL}/download`, { mission: dto });
        await TelemetryService.recordStageDuration('DOWNLOAD', (Date.now() - t_start_download) / 1000);
        videoPath = downloadRes.data.video_path;

        metrics.stages.download = {
          timeSec: downloadRes.data.download_time_sec,
          sizeMb: downloadRes.data.size_mb
        };
        await prisma.execution.update({
          where: { id: executionId },
          data: { checkpoint: { ...checkpoint, videoPath, metrics } }
        });
        await logMsg(executionId, `Download done → ${videoPath}`);
      }

      await TelemetryService.publishEvent(executionId, { type: 'PROGRESS', data: { percent: 30 } });

      // ── PHASE 2 — GENERATE CLIPS ───────────────────────────────────────────
      let generatedClips: any[];

      if (stageGTE(execution.stage, 'CLIPPING') && checkpoint.generatedClips?.length) {
        generatedClips = checkpoint.generatedClips;
        if (checkpoint.metrics) Object.assign(metrics, checkpoint.metrics);
        await logMsg(executionId, `Skipping clip generation (${generatedClips.length} clips)`);
      } else {
        await setStage(executionId, 'CLIPPING');
        await logMsg(executionId, `Generating clips from ${videoPath}...`);
        const t_start_clipping = Date.now();
        const clipsRes = await axios.post(`${WORKER_URL}/generate-clips`, {
          mission: dto,
          video_path: videoPath,
        });
        await TelemetryService.recordStageDuration('CLIPPING', (Date.now() - t_start_clipping) / 1000);
        generatedClips = clipsRes.data.clips;

        metrics.stages.clipGeneration = {
          totalTimeSec: clipsRes.data.processing_time_sec,
          workerMetrics: clipsRes.data.metrics
        };

        await prisma.execution.update({
          where: { id: executionId },
          data: { checkpoint: { ...checkpoint, videoPath, generatedClips, metrics } }
        });
        await logMsg(executionId, `Found ${generatedClips.length} potential viral clips.`);
      }

      await TelemetryService.publishEvent(executionId, { type: 'PROGRESS', data: { percent: 50 } });

      // ── PHASE 3 — PREP + BRAIN ─────────────────────────────────────────────
      const processedIndices = new Set<number>(
        execution.clips.filter(c => c.clipIndex !== null).map(c => c.clipIndex as number)
      );

      const finalClips = [...execution.clips];

      for (const [index, clip] of generatedClips.entries()) {
        if (processedIndices.has(index)) {
          await logMsg(executionId, `Clip ${index + 1}/${generatedClips.length} already processed, skipping`);
          continue;
        }

        await setStage(executionId, 'PREP');
        await logMsg(executionId, `Preparing audio/video for clip ${index + 1}/${generatedClips.length}...`);
        
        const t_start_prep = Date.now();
        const prepRes = await axios.post(`${PREP_URL}/edit`, {
          mission: dto,
          clip_path: clip.clip_path,
          noise_reduction: true,
          voice_clarity: true,
          target_lufs: -14.0,
        });
        await TelemetryService.recordStageDuration('PREP', (Date.now() - t_start_prep) / 1000);
        const preppedPath = prepRes.data.output_path;

        await setStage(executionId, 'BRAIN');
        await logMsg(executionId, `Analyzing transcript and generating strategy for clip ${index + 1}...`);
        
        const t_start_brain = Date.now();
        const briefRes = await axios.post(`${BRAIN_URL}/brief`, {
          mission: dto,
          clips: [clip],
        });
        await TelemetryService.recordStageDuration('BRAIN', (Date.now() - t_start_brain) / 1000);
        const script    = briefRes.data.script;
        const hashtags  = briefRes.data.hashtags;

        metrics.stages[`clip_${index}_prep`] = {
          totalTimeSec: prepRes.data.processing_time_sec,
          prepMetrics: prepRes.data.metrics
        };
        metrics.stages[`clip_${index}_brain`] = {
          brainMetrics: briefRes.data.metrics
        };

        const savedClip = await prisma.clip.create({
          data: {
            executionId,
            clipIndex: index,
            filePath: preppedPath,
            viralScore: clip.viral_score,
            hooks: script,
            hashtags,
            status: 'PENDING',
          },
        });

        finalClips.push(savedClip);

        const progressPercent = 50 + Math.round(((index + 1) / generatedClips.length) * 50);
        await TelemetryService.publishEvent(executionId, { type: 'PROGRESS', data: { percent: progressPercent } });
      }

      metrics.totalTimeMs = Date.now() - t0_job;

      // ── COMPLETE ───────────────────────────────────────────────────────────
      await prisma.execution.update({
        where: { id: executionId },
        data: {
          logs: { message: 'Success', clipsCount: finalClips.length, metrics },
          checkpoint: { ...checkpoint, metrics }
        },
      });
      await missionService.updateExecutionStatus(executionId, 'COMPLETED', 'COMPLETE');

      await setStage(executionId, 'COMPLETE');
      await logMsg(executionId, `Processing complete. Generated ${finalClips.length} clips.`);

      return { clipsCount: finalClips.length };
    }
  } catch (error: any) {
    let errorMessage = error.message;
    if (axios.isAxiosError(error) && error.response) {
      errorMessage = `[Python Microservice Error ${error.response.status}] ${JSON.stringify(error.response.data)}`;
    }
    
    await logMsg(executionId, `Job failed: ${errorMessage}`, 'ERROR');
    await TelemetryService.publishEvent(executionId, { type: 'ERROR', message: errorMessage });
    
    try {
      await prisma.execution.update({
        where: { id: executionId },
        data: { logs: { error: errorMessage, stack: error.stack } },
      });
      await missionService.updateExecutionStatus(executionId, 'FAILED');
    } catch (dbError) {
      console.error(`Failed to write FAILED state to DB:`, dbError);
    }
    throw error;
  }
}

export const executionWorker = new Worker('nexus-executions', processJob, {
  connection,
  concurrency: 2,
});

executionWorker.on('completed', (job) => {
  console.log(`Job ${job.id} completed.`);
});

executionWorker.on('failed', (job, err) => {
  console.log(`Job ${job?.id} failed: ${err.message}`);
});

console.log('BullMQ Worker started with TelemetryService support.');
