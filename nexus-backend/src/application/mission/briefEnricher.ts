import { MissionBrief, ExecutionPlan } from '../../domain/mission/types';
import { PLATFORM_CONFIG } from '../../domain/mission/PlatformConfig';

export function buildExecutionPlan(brief: MissionBrief): ExecutionPlan {
  const profile = PLATFORM_CONFIG[brief.platform] || PLATFORM_CONFIG['unknown'];
  return {
    schema_version: '1.0',
    export_profile: { schema_version: '1.0', ratio: profile.ratio, codec: 'h264', audio_hz: 48000, format: 'mp4' },
    agent_manifest: { schema_version: '1.0', agents: ['Worker', 'Prep', 'Brain'], estimated_compute_sec: brief.count * 60 },
    scheduling_hint: 'immediate',
  };
}
