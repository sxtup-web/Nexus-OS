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
  const data: any = { stage };
  if (extra) data.checkpoint = extra;
  
  await prisma.execution.update({
    where: { id: executionId },
    data,
  });
  
  await TelemetryService.publishEvent(executionId, {
    type: 'STAGE_CHANGE',
    stage,
    message: `Transitioned to stage: ${stage}`
  });
}

import { Logger } from '../utils/logger.js';

async function logMsg(executionId: string, message: string, level: 'INFO'|'WARN'|'ERROR' = 'INFO', requestId?: string) {
  if (level === 'ERROR') {
    Logger.error(message, { executionId, requestId });
  } else {
    Logger.info(message, { executionId, requestId });
  }
  
  await TelemetryService.publishEvent(executionId, {
    type: 'LOG_MESSAGE',
    message,
    level,
    requestId
  });
}

async function processJob(job: Job) {
  const { type, data, executionId, requestId } = job.data;
  await logMsg(executionId, `Starting job ${job.id}`, 'INFO', requestId);

  await wakeUpServices();
  
  let cancelInterval: any;

  try {
    const t0_job = Date.now();
    
    // Cancellation polling loop
    const abortController = new AbortController();
    
    cancelInterval = setInterval(async () => {
      try {
        const ex = await prisma.execution.findUnique({ where: { id: executionId }, select: { status: true } });
        if (ex?.status === 'CANCELLED') {
          abortController.abort();
          clearInterval(cancelInterval);
        }
      } catch (e) {}
    }, 5000);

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
        await logMsg(executionId, `Skipping download, using ${videoPath}`, 'INFO', requestId);
      } else {
        await setStage(executionId, 'DOWNLOAD');
        await logMsg(executionId, `Downloading video...`, 'INFO', requestId);
        const t_start_download = Date.now();
        const downloadRes = await axios.post(`${WORKER_URL}/download`, { mission: dto }, { headers: { 'X-Request-ID': requestId }, timeout: 720000, signal: abortController.signal });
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
        await logMsg(executionId, `Download done → ${videoPath}`, 'INFO', requestId);
      }

      await TelemetryService.publishEvent(executionId, { type: 'PROGRESS', data: { percent: 30 } });

      // ── PHASE 2 — GENERATE CLIPS ───────────────────────────────────────────
      let generatedClips: any[];

      if (stageGTE(execution.stage, 'CLIPPING') && checkpoint.generatedClips?.length) {
        generatedClips = checkpoint.generatedClips;
        if (checkpoint.metrics) Object.assign(metrics, checkpoint.metrics);
        await logMsg(executionId, `Skipping clip generation (${generatedClips.length} clips)`, 'INFO', requestId);
      } else {
        await setStage(executionId, 'CLIPPING');
        await logMsg(executionId, `Generating clips from ${videoPath}...`, 'INFO', requestId);
        const t_start_clipping = Date.now();
        const clipsRes = await axios.post(`${WORKER_URL}/generate-clips`, {
          mission: dto,
          video_path: videoPath,
        }, { headers: { 'X-Request-ID': requestId }, timeout: 1200000, signal: abortController.signal });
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
        await logMsg(executionId, `Found ${generatedClips.length} potential viral clips.`, 'INFO', requestId);
      }

      await TelemetryService.publishEvent(executionId, { type: 'PROGRESS', data: { percent: 50 } });

      // ── PHASE 3 — PREP + BRAIN (PARALELO Y CON TOLERANCIA A FALLOS) ────────
      const processedIndices = new Set<number>(
        execution.clips.filter(c => c.clipIndex !== null).map(c => c.clipIndex as number)
      );

      const finalClips = [...execution.clips];
      const CONCURRENCY = parseInt(process.env.CLIP_CONCURRENCY || '3');

      const processClip = async (clip: any, index: number) => {
        if (processedIndices.has(index)) {
          await logMsg(executionId, `Clip ${index + 1}/${generatedClips.length} already processed, skipping`, 'INFO', requestId);
          return { skipped: true, index };
        }

        await setStage(executionId, 'PREP_AND_BRAIN', { currentClipIndex: index });
        await logMsg(executionId, `Processing Prep and Brain for clip ${index + 1}/${generatedClips.length}...`, 'INFO', requestId);
        
        const t_start_par = Date.now();
        const [prepRes, briefRes] = await Promise.all([
          axios.post(`${PREP_URL}/edit`, {
            mission: dto,
            clip_path: clip.clip_path,
            noise_reduction: true,
            voice_clarity: true,
            target_lufs: -14.0,
          }, { headers: { 'X-Request-ID': requestId }, timeout: parseInt(process.env.TIMEOUT_PREP_MS || '600000'), signal: abortController.signal }),
          axios.post(`${BRAIN_URL}/brief`, {
            mission: dto,
            clips: [clip],
          }, { headers: { 'X-Request-ID': requestId }, timeout: parseInt(process.env.TIMEOUT_BRAIN_MS || '180000'), signal: abortController.signal })
        ]);
        
        const preppedPath = prepRes.data.output_path;
        const script    = briefRes.data.script;
        const hashtags  = briefRes.data.hashtags;

        const clipMetrics = {
          prep: {
            totalTimeSec: prepRes.data.processing_time_sec,
            prepMetrics: prepRes.data.metrics
          },
          brain: {
            brainMetrics: briefRes.data.metrics
          }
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

        return { savedClip, index, clipMetrics, skipped: false };
      };

      const clipBatches = [];
      for (let i = 0; i < generatedClips.length; i += CONCURRENCY) {
        clipBatches.push(generatedClips.slice(i, i + CONCURRENCY).map((c: any, idx: number) => ({ clip: c, originalIndex: i + idx })));
      }

      let totalProcessed = processedIndices.size;

      for (const batch of clipBatches) {
        const batchPromises = batch.map(async ({ clip, originalIndex }: { clip: any, originalIndex: number }): Promise<any> => {
          try {
            return await processClip(clip, originalIndex);
          } catch (error: any) {
            let errorMessage = error.message;
            if (axios.isAxiosError(error) && error.response) {
              errorMessage = `[Python Microservice Error ${error.response.status}] ${JSON.stringify(error.response.data)}`;
            }
            await logMsg(executionId, `Clip ${originalIndex + 1}/${generatedClips.length} failed: ${errorMessage}`, 'ERROR', requestId);
            return { error: errorMessage, index: originalIndex, skipped: false };
          }
        });

        const results = await Promise.all(batchPromises);

        for (const res of results) {
          if (!res.skipped && !res.error && res.savedClip) {
            finalClips.push(res.savedClip);
            metrics.stages[`clip_${res.index}_prep`] = res.clipMetrics?.prep;
            metrics.stages[`clip_${res.index}_brain`] = res.clipMetrics?.brain;
            totalProcessed++;
          } else if (res.error) {
            totalProcessed++; 
            metrics.stages[`clip_${res.index}_error`] = res.error;
          }
        }

        const progressPercent = 50 + Math.round((totalProcessed / generatedClips.length) * 50);
        await TelemetryService.publishEvent(executionId, { type: 'PROGRESS', data: { percent: Math.min(100, progressPercent) } });
      }
      
      const failedClipsCount = generatedClips.length - finalClips.length;
      if (failedClipsCount > 0 && finalClips.length > 0) {
          await logMsg(executionId, `${failedClipsCount} clips failed processing, but continuing with ${finalClips.length} successful ones.`, 'WARN', requestId);
      } else if (finalClips.length === 0 && generatedClips.length > 0) {
          throw new Error("All clips failed processing in Phase 3. Cannot continue.");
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
      await logMsg(executionId, `Processing complete. Generated ${finalClips.length} clips.`, 'INFO', requestId);

      return { clipsCount: finalClips.length };
    }
  } catch (error: any) {
    let errorMessage = error.message;
    if (axios.isAxiosError(error) && error.response) {
      errorMessage = `[Python Microservice Error ${error.response.status}] ${JSON.stringify(error.response.data)}`;
    } else if (error.name === 'AbortError' || error.message.includes('canceled')) {
      errorMessage = 'Misión cancelada por el usuario.';
    }
    
    await logMsg(executionId, `Job failed: ${errorMessage}`, 'ERROR', requestId);
    await TelemetryService.publishEvent(executionId, { type: 'ERROR', message: errorMessage });
    
    try {
      const ex = await prisma.execution.findUnique({ where: { id: executionId }, select: { status: true } });
      if (ex?.status !== 'CANCELLED') {
        await prisma.execution.update({
          where: { id: executionId },
          data: { logs: { error: errorMessage, stack: error.stack } },
        });
        await missionService.updateExecutionStatus(executionId, 'FAILED', undefined);
      }
    } catch (dbError) {
      console.error(`Failed to write FAILED state to DB:`, dbError);
    }
    throw error;
  } finally {
    if (cancelInterval) clearInterval(cancelInterval);
  }
}

export const executionWorker = new Worker('nexus-executions', processJob, {
  connection,
  concurrency: parseInt(process.env.WORKER_CONCURRENCY || '2'),
});

executionWorker.on('completed', (job) => {
  console.log(`Job ${job.id} completed.`);
});

executionWorker.on('failed', (job, err) => {
  console.log(`Job ${job?.id} failed: ${err.message}`);
});

console.log('BullMQ Worker started with TelemetryService support.');
