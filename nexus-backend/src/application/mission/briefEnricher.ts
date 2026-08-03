import { MissionBrief, ExecutionPlan, PlatformId } from '../../domain/mission/types';
import { PLATFORM_CONFIG } from '../../domain/mission/PlatformConfig';

export function buildExecutionPlan(brief: MissionBrief): ExecutionPlan {
  let platform = 'unknown';
  if (brief.url) {
    if (brief.url.includes('tiktok.com')) platform = 'tiktok';
    else if (brief.url.includes('youtube.com/shorts')) platform = 'shorts';
    else if (brief.url.includes('youtube.com') || brief.url.includes('youtu.be')) platform = 'youtube';
    else if (brief.url.includes('instagram.com/reel')) platform = 'reels';
  }
  const profile = PLATFORM_CONFIG[platform as PlatformId] || PLATFORM_CONFIG['unknown'];
  return {
    schema_version: '1.0',
    export_profile: { schema_version: '1.0', ratio: profile.ratio, codec: 'h264', audio_hz: 48000, format: 'mp4' },
    agent_manifest: { schema_version: '1.0', agents: ['Worker', 'Prep', 'Brain'], estimated_compute_sec: brief.count * 60 },
    scheduling_hint: 'immediate',
  };
}
