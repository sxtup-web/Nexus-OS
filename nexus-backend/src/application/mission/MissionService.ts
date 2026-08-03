import { v4 as uuidv4 } from 'uuid';
import { Mission } from '../../domain/mission/Mission';
import { MissionRepository } from '../../domain/mission/MissionRepository';
import { MissionBrief, ExecutionPlan } from '../../domain/mission/types';
import { executionQueue } from '../../queue';
import { MissionExecutionDto } from '../../api/dto/MissionExecutionDto';
import { MissionOperationalStatus, ExecutionOperationalStatus } from '../../domain/mission/MissionStatus';
import { prisma } from '../../db/client';

export class MissionService {
  constructor(private readonly repository: MissionRepository) {}

  /**
   * Creates a new Mission, initializes the first Execution, and enqueues the job.
   */
  async createMission(projectId: string, brief: MissionBrief, plan: ExecutionPlan, requestId?: string): Promise<{ mission: Mission, jobId: string }> {
    const missionId = uuidv4();
    const executionId = uuidv4();

    const mission = new Mission(
      missionId,
      projectId,
      'QUEUED',
      brief,
      plan,
      executionId,
      new Date(),
      new Date()
    );

    // 1. Save the mission aggregate
    await this.repository.save(mission);

    // 2. Create the operational execution (attempt 1)
    await this.repository.createExecution(executionId, missionId, 1);

    // 3. Enqueue the job in BullMQ
    const dto: MissionExecutionDto = {
      schema_version: '1.0',
      execution_id: executionId,
      brief: mission.brief,
      plan: mission.plan
    };

    const job = await executionQueue.add('process-video', {
      type: 'PROCESS_VIDEO',
      executionId: executionId, // BullMQ level tracking
      requestId: requestId,
      data: dto
    });

    return { mission, jobId: job.id! };
  }

  /**
   * Retries a FAILED mission. Creates a new execution, updates activeExecutionId, and enqueues.
   */
  async retryMission(missionId: string): Promise<{ mission: Mission, jobId: string }> {
    const mission = await this.repository.findById(missionId);
    if (!mission) {
      throw new Error(`Mission ${missionId} not found`);
    }

    if (mission.status !== 'FAILED') {
      throw new Error(`Cannot retry mission ${missionId}. Current status is ${mission.status}`);
    }

    // Determine the next attempt number by counting existing executions
    const attemptCount = await prisma.execution.count({ where: { missionId: mission.id } });
    const newExecutionId = uuidv4();

    // 1. Update Mission Domain State
    mission.activeExecutionId = newExecutionId;
    mission.status = 'QUEUED';
    mission.updatedAt = new Date();

    // 2. Save the mission aggregate
    await this.repository.save(mission);

    // 3. Create the new operational execution (attempt N+1)
    await this.repository.createExecution(newExecutionId, mission.id, attemptCount + 1);

    // 4. Enqueue the job in BullMQ
    const dto: MissionExecutionDto = {
      schema_version: '1.0',
      execution_id: newExecutionId,
      brief: mission.brief,
      plan: mission.plan
    };

    const job = await executionQueue.add('process-video', {
      type: 'PROCESS_VIDEO',
      executionId: newExecutionId,
      data: dto
    });

    return { mission, jobId: job.id! };
  }

  /**
   * Called by the worker (or queue listeners) to synchronize execution state with the mission state.
   */
  async updateExecutionStatus(executionId: string, executionStatus: ExecutionOperationalStatus, stage?: string): Promise<void> {
    // 1. Update the execution operational status
    await this.repository.updateExecution(executionId, executionStatus, stage);

    // 2. Fetch the mission directly using Prisma to bypass Zod hydration
    // To do this, we need to know the missionId for this execution
    const execRecord = await prisma.execution.findUnique({ where: { id: executionId }, select: { missionId: true } });
    if (!execRecord) return; // Should not happen

    const mission = await prisma.mission.findUnique({ where: { id: execRecord.missionId }, select: { id: true, status: true, activeExecutionId: true }});
    if (!mission) return;

    // Only sync if this is the active execution
    if (mission.activeExecutionId !== executionId) {
      return;
    }

    // Map Execution status to Mission status
    let newMissionStatus: MissionOperationalStatus | null = null;
    
    switch (executionStatus) {
      case 'RUNNING':
        newMissionStatus = 'RUNNING';
        break;
      case 'COMPLETED':
        newMissionStatus = 'COMPLETED';
        break;
      case 'FAILED':
        newMissionStatus = 'FAILED';
        break;
      case 'PENDING':
      case 'RETRYING':
        newMissionStatus = 'QUEUED';
        break;
    }

    if (newMissionStatus && mission.status !== newMissionStatus) {
      await prisma.mission.update({
        where: { id: mission.id },
        data: { status: newMissionStatus, updatedAt: new Date() }
      });
    }
  }
}
