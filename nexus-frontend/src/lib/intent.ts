import { MissionRules } from '../../../nexus-backend/src/domain/mission/rules';

export interface MissionDraft {
  url?: string;
  count?: number;
  duration?: number;
  niche?: string;
  isConfirmed?: boolean;
}

export interface IntentExtractionResult {
  draft: MissionDraft;
  missingFields: (keyof MissionDraft)[];
  clarificationMessage?: string;
}

export interface IntentExtractor {
  extract(message: string, currentDraft: MissionDraft): IntentExtractionResult;
}

export class RegexIntentExtractor implements IntentExtractor {
  
  extract(message: string, currentDraft: MissionDraft): IntentExtractionResult {
    const text = message.toLowerCase();
    const newDraft = { ...currentDraft };
    let clarificationMessage = undefined;

    // 1. URL Extraction
    if (!newDraft.url) {
      const urlMatch = message.match(/(https?:\/\/[^\s]+)/);
      if (urlMatch) {
        newDraft.url = urlMatch[0];
      }
    }

    // 2. Count Extraction
    if (!newDraft.count) {
      const numMap: Record<string, number> = { 'un':1, 'uno':1, 'dos':2, 'tres':3, 'cuatro':4, 'cinco':5, 'seis':6 };
      let match = text.match(/\b(un|uno|dos|tres|cuatro|cinco|seis|\d+)\s*(clips?|videos?|fragmentos?|cortos?)\b/);
      if (match) {
        newDraft.count = isNaN(Number(match[1])) ? numMap[match[1]] : parseInt(match[1]);
      } else {
        // Fallback: look for generic small numbers only if the text mentions clips/videos somewhere
        if (text.includes("clip") || text.includes("video") || text.includes("corto")) {
          const looseMatch = text.match(/\b(uno|dos|tres|cuatro|cinco)\b/);
          if (looseMatch) {
            newDraft.count = numMap[looseMatch[1]];
          }
        }
      }
    }

    // 3. Duration Extraction
    if (!newDraft.duration) {
      // Avoid guessing on ranges
      const rangeMatch = text.match(/entre\s+(\d+)\s+y\s+(\d+)\s+(segundos?|minutos?|s)/);
      if (rangeMatch) {
        clarificationMessage = `Entendí que buscas una duración entre ${rangeMatch[1]} y ${rangeMatch[2]} ${rangeMatch[3]}. ¿Prefieres que utilice ${rangeMatch[1]}s, ${rangeMatch[2]}s, o indícame un valor exacto.`;
      } else {
        const minMatch = text.match(/medio\s+minuto/);
        const fullMinMatch = text.match(/un\s+minuto/);
        if (minMatch) newDraft.duration = 30;
        else if (fullMinMatch) newDraft.duration = 60;
        else {
          const secMatch = text.match(/(\d+)\s*(segundos?|segs?|s\b)/);
          if (secMatch) newDraft.duration = parseInt(secMatch[1]);
        }
      }
      
      // Enforce domain rules for duration
      if (newDraft.duration !== undefined) {
        if (newDraft.duration < MissionRules.MIN_DURATION) {
          clarificationMessage = `El mínimo permitido es ${MissionRules.MIN_DURATION} segundos. ¿Quieres usar ${MissionRules.MIN_DURATION}?`;
          newDraft.duration = undefined;
        } else if (newDraft.duration > MissionRules.MAX_DURATION) {
          clarificationMessage = `El máximo permitido es ${MissionRules.MAX_DURATION} segundos. ¿Quieres usar ${MissionRules.MAX_DURATION}?`;
          newDraft.duration = undefined;
        }
      }
    }

    // 4. Niche Extraction (simplified regex for common Spanish patterns)
    // Find "sobre X", "de X", "estilo X"
    const nicheMatch = text.match(/(?:sobre|de|estilo|tem[áa]tica|es)\s+([a-záéíóúñ]+(?:\s+[a-záéíóúñ]+){0,2})/);
    if (nicheMatch) {
      const val = nicheMatch[1].trim();
      // Ignore matches that are just duration/counts or common conversational filler
      if (!val.includes("segundo") && !val.includes("clip") && !val.includes("minuto") && !val.includes("este") && !val.includes("siguiente")) {
        newDraft.niche = val;
      }
    } else {
      // Fallback: if they just send a short phrase while awaiting niche
      if (text.split(' ').length <= 4 && !text.match(/\d+/) && !text.includes('http')) {
        newDraft.niche = text.replace(/^(el nicho es|mi nicho es|es)\s+/i, '').trim();
      }
    }

    // Determine missing fields (excluding isConfirmed)
    const requiredFields: (keyof MissionDraft)[] = ['url', 'count', 'duration', 'niche'];
    const missingFields = requiredFields.filter(field => !newDraft[field]);

    return {
      draft: newDraft,
      missingFields,
      clarificationMessage
    };
  }
}
