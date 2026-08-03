import IORedis from 'ioredis';
import { prisma } from '../db/client.js';

const redisHost = process.env.REDIS_HOST || '127.0.0.1';
const redisPort = parseInt(process.env.REDIS_PORT || '6379');

const pubClient = new IORedis({ host: redisHost, port: redisPort, maxRetriesPerRequest: null });

type WorkflowEventType = 'SNAPSHOT' | 'STAGE_CHANGE' | 'PROGRESS' | 'LOG_MESSAGE' | 'WARN' | 'ERROR' | 'METRIC_UPDATE' | 'COMPLETE';

interface WorkflowEventPayload {
  type: WorkflowEventType;
  version: string;
  timestamp: string;
  workflowId: string;
  stage?: string;
  message?: string;
  level?: 'INFO' | 'WARN' | 'ERROR';
  data?: any;
  requestId?: string;
}

export class TelemetryService {
  /**
   * Publish a real-time event to Redis Pub/Sub
   */
  static async publishEvent(workflowId: string, event: Omit<WorkflowEventPayload, 'timestamp' | 'version' | 'workflowId'>) {
    const fullEvent: WorkflowEventPayload = {
      ...event,
      version: 'v1',
      timestamp: new Date().toISOString(),
      workflowId
    };

    await pubClient.publish(`telemetry:workflow:${workflowId}`, JSON.stringify(fullEvent));

    // Persist milestones
    if (['STAGE_CHANGE', 'WARN', 'ERROR', 'COMPLETE'].includes(event.type)) {
      try {
        await prisma.workflowEvent.create({
          data: {
            executionId: workflowId, 
            type: event.type,
            stage: event.stage,
            message: event.message,
            level: event.level || (event.type === 'WARN' ? 'WARN' : event.type === 'ERROR' ? 'ERROR' : 'INFO'),
            version: 'v1',
            metadata: event.data ? (event.data as object) : undefined,
          }
        });
      } catch (err) {
        console.error(`[Telemetry] Failed to persist milestone for ${workflowId}:`, err);
      }
    }
  }

  /**
   * Subscribe to a workflow's events stream
   */
  static subscribe(workflowId: string, onMessage: (event: WorkflowEventPayload) => void): () => void {
    const subClient = new IORedis({ host: redisHost, port: redisPort, maxRetriesPerRequest: null });
    const channel = `telemetry:workflow:${workflowId}`;

    subClient.subscribe(channel, (err) => {
      if (err) console.error(`[Telemetry] Failed to subscribe to ${channel}:`, err);
    });

    subClient.on('message', (ch, message) => {
      if (ch === channel) {
        try {
          const event = JSON.parse(message) as WorkflowEventPayload;
          onMessage(event);
        } catch (e) {
          console.error(`[Telemetry] Failed to parse message from ${channel}`);
        }
      }
    });

    return () => {
      subClient.unsubscribe(channel);
      subClient.quit();
    };
  }

  /**
   * Fetch all historical stage metrics for ETA calculation
   */
  static async getStageMetrics() {
    try {
      const metrics = await prisma.stageMetric.findMany();
      return metrics.reduce((acc: any, m: any) => {
        acc[m.stage] = m.avgTimeSec;
        return acc;
      }, {});
    } catch (err) {
      console.error('[Telemetry] Error fetching stage metrics', err);
      return {};
    }
  }

  /**
   * Record a stage duration to update the historical average
   */
  static async recordStageDuration(stage: string, durationSec: number) {
    try {
      const metric = await prisma.stageMetric.findUnique({ where: { stage } });
      if (!metric) {
        await prisma.stageMetric.create({
          data: { stage, avgTimeSec: durationSec, totalRuns: 1 }
        });
      } else {
        const newAvg = ((metric.avgTimeSec * metric.totalRuns) + durationSec) / (metric.totalRuns + 1);
        await prisma.stageMetric.update({
          where: { stage },
          data: { avgTimeSec: newAvg, totalRuns: metric.totalRuns + 1 }
        });
      }
    } catch (err) {
      console.error(`[Telemetry] Error updating metric for ${stage}`, err);
    }
  }

  /**
   * Temporary map for tracking requestId by missionId for SSE observability
   */
  static async setMissionRequestId(missionId: string, requestId: string) {
    try {
      await pubClient.setex(`telemetry:reqmap:${missionId}`, 3600, requestId);
    } catch (err) {
      console.error(`[Telemetry] Failed to set req mapping for ${missionId}`);
    }
  }

  static async getMissionRequestId(missionId: string): Promise<string | null> {
    try {
      return await pubClient.get(`telemetry:reqmap:${missionId}`);
    } catch (err) {
      return null;
    }
  }
}

