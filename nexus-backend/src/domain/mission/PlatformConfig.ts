import { PlatformId, VideoRatio } from './types';

export interface PlatformSettings {
  ratio: VideoRatio;
}

export const PLATFORM_CONFIG: Record<PlatformId, PlatformSettings> = {
  tiktok: { ratio: '9:16' },
  shorts: { ratio: '9:16' },
  reels: { ratio: '9:16' },
  youtube: { ratio: '16:9' },
  unknown: { ratio: '16:9' } // Safe fallback
};
