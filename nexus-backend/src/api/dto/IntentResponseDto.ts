import { MissionBrief, ExecutionPlan } from '../../domain/mission/types';

export type ConversationalParseResult = 'understood' | 'needs_clarification' | 'error';

export interface IntentResponseDto {
  parse_result: ConversationalParseResult;
  confidence: number;
  action_required: 'review_fields' | null;
  brief?: MissionBrief;
  execution_plan?: ExecutionPlan;
  clarification_msg?: string;
  _meta: { brain_latency_sec: number; node_latency_ms: number };
}
