import { PrismaClient } from '@prisma/client';
import { Mission } from '../../domain/mission/Mission';
import { MissionRepository } from '../../domain/mission/MissionRepository';
import { MissionBriefSchema } from '../../application/mission/briefValidator';
import { MissionOperationalStatus } from '../../domain/mission/MissionStatus';
import { ExecutionPlan } from '../../domain/mission/types';

// We share a single PrismaClient instance per standard practices, or receive it via DI.
// For now, we import the existing client instance.
import { prisma } from '../../db/client';

export class PrismaMissionRepository implements MissionRepository {
  
  async save(mission: Mission): Promise<void> {
    // We map the Domain aggregate to the Prisma Execution schema.
    const data = {
      projectId: mission.projectId,
      status: mission.status,
      // Map missionBrief and executionPlan to Prisma JSON
      missionBrief: mission.brief as any, 
      executionPlan: mission.plan as any,
    };

    // Upsert or update depending on if the mission already exists.
    // In our domain, we assume the ID is provided or created upfront.
    const existing = await prisma.execution.findUnique({ where: { id: mission.id } });

    if (existing) {
      await prisma.execution.update({
        where: { id: mission.id },
        data: {
          ...data,
          updatedAt: mission.updatedAt
        }
      });
    } else {
      await prisma.execution.create({
        data: {
          id: mission.id,
          ...data,
          createdAt: mission.createdAt,
          updatedAt: mission.updatedAt
        }
      });
    }
  }

  async findById(id: string): Promise<Mission | null> {
    const record = await prisma.execution.findUnique({
      where: { id }
    });

    if (!record) return null;

    // Strict validation/rehydration of Domain Objects from Prisma JSON
    // If the DB has invalid JSON, we fail loudly here (Anti-Corruption).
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
      record.createdAt,
      record.updatedAt,
      // checkpoint, logs, etc could go into metadata if needed
      { stage: record.stage, niche: record.niche } 
    );
  }
}
