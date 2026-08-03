import { MissionBrief, ExecutionPlan } from './types';
import { MissionOperationalStatus } from './MissionStatus';

/**
 * Mission is the Aggregate Root of the system.
 * It encapsulates the user's intent (MissionBrief) and the technical strategy (ExecutionPlan).
 */
export class Mission {
  constructor(
    public readonly id: string, // Logical Mission ID
    public readonly projectId: string,
    public status: MissionOperationalStatus,
    public readonly brief: MissionBrief,
    public readonly plan: ExecutionPlan,
    public activeExecutionId: string | null,
    public readonly createdAt: Date,
    public updatedAt: Date,
    public metadata?: Record<string, any>
  ) {}

  /**
   * Domain behavior: Update the operational status of the mission.
   */
  public updateStatus(newStatus: MissionOperationalStatus): void {
    this.status = newStatus;
    this.updatedAt = new Date();
  }
}
