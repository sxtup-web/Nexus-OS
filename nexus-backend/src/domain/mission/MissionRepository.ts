import { Mission } from './Mission';

/**
 * Interface for Mission persistence.
 * Resides in Domain Layer to ensure Dependency Inversion.
 * Concrete implementations (e.g. PrismaMissionRepository) belong in Infrastructure.
 */
export interface MissionRepository {
  /**
   * Persists a Mission aggregate to the storage medium.
   */
  save(mission: Mission): Promise<void>;

  /**
   * Retrieves a Mission aggregate by its ID.
   */
  findById(id: string): Promise<Mission | null>;

  /**
   * Creates a new Execution record for a Mission (Operational).
   * Generates attempting logic explicitly.
   */
  createExecution(executionId: string, missionId: string, attempt: number): Promise<void>;

  /**
   * Updates an existing Execution record status.
   */
  updateExecution(executionId: string, status: string, stage?: string): Promise<void>;
}
