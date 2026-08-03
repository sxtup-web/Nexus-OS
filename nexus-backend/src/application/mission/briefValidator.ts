import { z } from 'zod';
import { MissionBrief } from '../../domain/mission/types';

import { MissionRules } from '../../domain/mission/rules';

/**
 * IMPORTANT: This schema must perfectly mirror the Pydantic model in python_shared/nexus_core/dto.py
 * Any changes here MUST be synchronized with the Python layer.
 */
export const MissionBriefSchema = z.object({
  schema_version: z.literal('1.0').default('1.0'),
  url: z.string().url(),
  niche: z.string().min(1),
  count: z.number().int().min(MissionRules.MIN_COUNT).max(MissionRules.MAX_COUNT),
  duration_sec: z.number().int().min(MissionRules.MIN_DURATION).max(MissionRules.MAX_DURATION),
}).strict();

export function validateBrief(data: any): MissionBrief {
  return MissionBriefSchema.parse(data) as MissionBrief;
}
