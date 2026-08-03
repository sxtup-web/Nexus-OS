import { PrismaClient } from '@prisma/client';
import { Mission } from '../../domain/mission/Mission';
import { MissionRepository } from '../../domain/mission/MissionRepository';
import { MissionBriefSchema } from '../../application/mission/briefValidator';
import { MissionOperationalStatus } from '../../domain/mission/MissionStatus';
import { ExecutionPlan } from '../../domain/mission/types';

import { prisma } from '../../db/client';

export class PrismaMissionRepository implements MissionRepository {
  
  async save(mission: Mission): Promise<void> {
    const data = {
      projectId: mission.projectId,
      status: mission.status,
      missionBrief: mission.brief as any, 
      executionPlan: mission.plan as any,
      activeExecutionId: mission.activeExecutionId,
    };

    const existing = await prisma.mission.findUnique({ where: { id: mission.id } });

    if (existing) {
      await prisma.mission.update({
        where: { id: mission.id },
        data: {
          ...data,
          updatedAt: mission.updatedAt
        }
      });
    } else {
      await prisma.mission.create({
        data: {
          id: mission.id,
          ...data,
          createdAt: mission.createdAt,
          updatedAt: mission.updatedAt
        }
      });
    }
  }

  async createExecution(executionId: string, missionId: string, attempt: number): Promise<void> {
    await prisma.execution.create({
      data: {
        id: executionId,
        missionId: missionId,
        attempt,
        status: 'PENDING',
        stage: 'INIT',
      }
    });
  }

  async updateExecution(executionId: string, status: string, stage?: string): Promise<void> {
    const data: any = { status };
    if (stage) data.stage = stage;
    await prisma.execution.update({
      where: { id: executionId },
      data,
    });
  }

  async findById(id: string): Promise<Mission | null> {
    const record = await prisma.mission.findUnique({
      where: { id }
    });

    if (!record) return null;

    const brief = record.missionBrief 
      ? MissionBriefSchema.parse(record.missionBrief)
      : null;
      
    const plan = record.executionPlan as ExecutionPlan | null;

    if (!brief || !plan) {
      throw new Error(`Mission ${id} is missing brief or plan in DB, cannot rehydrate.`);
    }

    return new Mission(
      record.id,
      record.projectId,
      record.status as MissionOperationalStatus,
      brief,
      plan,
      record.activeExecutionId,
      record.createdAt,
      record.updatedAt
    );
  }
}
