import { z } from 'zod';
import { MissionBrief } from '../../domain/mission/types';

export const MissionBriefSchema = z.object({
  schema_version: z.literal('1.0').default('1.0'),
  url: z.string().nullable().default(null),
  platform: z.preprocess(
    (val) => (typeof val === 'string' ? val.toLowerCase() : 'unknown'),
    z.enum(['tiktok', 'shorts', 'reels', 'youtube', 'unknown']).catch('unknown')
  ),
  niche: z.string().default('general'),
  count: z.number().int().positive().catch(3),
  duration_sec: z.number().int().positive().catch(30),
  strategy: z.string().default(''),
});

export function validateBrief(data: any): MissionBrief {
  return MissionBriefSchema.parse(data) as MissionBrief;
}
