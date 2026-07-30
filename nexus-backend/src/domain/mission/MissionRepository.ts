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
}
