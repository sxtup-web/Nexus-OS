/**
 * src/domain/mission/types.ts
 *
 * Core domain contracts for the Mission capability.
 * Pure TypeScript — no framework, no library dependencies.
 * Consumed by: API layer, application services, Worker, and future Frontend.
 *
 * ADR-003: Domain layer separation (Intent vs Execution)
 */

// ── Primitive types ───────────────────────────────────────────────────────────

/** Platform validated against PLATFORM_CONFIG — never raw LLM output. */
export type PlatformId = 'tiktok' | 'shorts' | 'reels' | 'youtube' | 'unknown';

/** Aspect ratio derived deterministically from platform. */
export type VideoRatio = '9:16' | '16:9' | '1:1';

/** Agents currently active in the Nexus OS system. */
type AgentId = 'Brain' | 'Prep' | 'Worker';

// ── MissionBrief (user intent) ────────────────────────────────────────────────

/**
 * Represents what the user wants.
 * Contains ONLY user intent fields — no infrastructure, no execution details.
 * 
 * IMPORTANT: This contract is manually synced with python_shared/nexus_core/dto.py
 * Any changes here MUST be mirrored in the Python Pydantic model.
 */
export interface MissionBrief {
  schema_version: '1.0';
  url: string;
  niche: string;
  count: number;
  duration_sec: number;
}

// ── ExportProfile (execution detail) ─────────────────────────────────────────

/**
 * Technical export configuration derived from the platform.
 * Independent entity — can evolve without changing MissionBrief.
 */
interface ExportProfile {
  schema_version: '1.0';
  ratio: VideoRatio;
  codec: 'h264';
  audio_hz: 48000;
  format: 'mp4';
}

// ── AgentManifest (execution detail) ─────────────────────────────────────────

/**
 * Describes which agents will participate and the estimated compute time.
 * Independent entity — a future MissionScheduler can swap this without
 * modifying MissionBrief or the ExecutionPlan contract.
 */
interface AgentManifest {
  schema_version: '1.0';
  agents: AgentId[];
  estimated_compute_sec: number;
}

// ── ExecutionPlan (system intent) ─────────────────────────────────────────────

/**
 * Represents how the system will execute the user's intent.
 * Derived from MissionBrief — never from user input directly.
 *
 * scheduling_hint is 'immediate' by default.
 * A future MissionScheduler receives this plan and returns a
 * ScheduledExecutionPlan without modifying this contract.
 */
export interface ExecutionPlan {
  schema_version: '1.0';
  export_profile: ExportProfile;
  agent_manifest: AgentManifest;
  scheduling_hint: 'immediate';
}
