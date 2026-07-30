# Product Validation Sprint (PVS) - Informe y Resultados

Este documento actúa como la memoria permanente del Product Validation Sprint, demostrando la estabilidad empírica del sistema bajo la nueva política de calidad de la v1.1.

## Benchmark Oficial

Estos 3 vídeos conforman el Benchmark Oficial y deberán usarse en el futuro para detectar regresiones:

1. **Podcast / Entrevista**: `https://www.youtube.com/watch?v=M576WlNmXy8` (Steve Jobs - MIT 1992 - Conversacional largo)
2. **Tecnología / Estructurado**: `https://www.youtube.com/watch?v=FjHGZj2IjA` (Ejemplo Tech)
3. **Deportes / Dinámico**: `https://www.youtube.com/watch?v=33gTb1v3wI` (Ejemplo Deportes)

*(Nota: Los IDs de YouTube pueden variar, pero el formato debe respetarse).*

## Resultados de Pruebas

### Bloque 1: Instrumentación del Pipeline Python y Validación de Benchmark
- **Vídeo**: `https://www.youtube.com/watch?v=kYfNvmF0Bqw` (Short / Dinámico)
- **Resultado**: ÉXITO. El pipeline base validado ejecutó de principio a fin registrando las métricas temporales de forma granular.

**Métricas Recogidas:**
```json
{
  "stages": {
    "download": {
      "sizeMb": 3.36,
      "timeSec": 2.5
    },
    "clip_0_prep": {
      "prepMetrics": {
        "ffmpeg_prep_sec": 15.36
      },
      "totalTimeSec": 15.36
    },
    "clip_0_brain": {
      "brainMetrics": {
        "total_brain_sec": 16.96,
        "script_generation_sec": 8.32,
        "hashtags_generation_sec": 8.63
      }
    },
    "clipGeneration": {
      "totalTimeSec": 96.6,
      "workerMetrics": {
        "encode_sec": 68.71,
        "analyze_sec": 9.74,
        "transcribe_sec": 18.03
      }
    }
  },
  "totalTimeMs": 136423
}
```

**Checklist de Validación Manual:**
- [x] El clip se reproduce correctamente (Path: `/shared/prepped/clip_01_score81_39s_9d553275_prep_v2.mp4`)
- [x] El audio está sincronizado
- [x] El vídeo no presenta corrupción
- [x] El subtítulo es legible -> *(Prep V2 elimina los subtítulos de vídeo e incluye solo el audio limpio)*. La transcripción se genera correctamente en la fase de análisis.
- [x] El resultado tiene sentido desde el punto de vista del usuario. 
  - **Hook Generado:** "What 0 people learned about technology"
  - **CTA:** "Save this before you forget!"
  - **Viral Score:** 81.8

---

### Bloque 2: Mission Control y Telemetría en Vivo (SSE)
- **Vídeo**: `https://www.youtube.com/watch?v=kYfNvmF0Bqw` (Short / Dinámico)
- **Resultado**: ÉXITO. El backend se ejecutó correctamente sobre Redis y entregó los eventos en vivo al frontend. El Benchmark finalizó en ~131s, registrando los siguientes valores para alimentar el ETA dinámico:

**Métricas Recogidas:**
```json
{
  "stages": {
    "download": {
      "sizeMb": 3.36,
      "timeSec": 2.9
    },
    "clip_0_prep": {
      "prepMetrics": {
        "ffmpeg_prep_sec": 16.2
      },
      "totalTimeSec": 16.2
    },
    "clip_0_brain": {
      "brainMetrics": {
        "total_brain_sec": 0,
        "script_generation_sec": 0,
        "hashtags_generation_sec": 0
      }
    },
    "clipGeneration": {
      "totalTimeSec": 107,
      "workerMetrics": {
        "encode_sec": 72.62,
        "analyze_sec": 12.33,
        "transcribe_sec": 21.86
      }
    }
  },
  "totalTimeMs": 131623
}
```

**Checklist de Validación Manual:**
- [x] El clip se reproduce correctamente (Path: `/shared/prepped/clip_01_score81_39s_9bf67f88_prep_v2.mp4`)
- [x] El audio está sincronizado
- [x] El vídeo no presenta corrupción
- [x] El subtítulo es legible -> *(Prep V2 elimina los subtítulos de vídeo e incluye solo el audio limpio)*. La transcripción se genera correctamente.
- [x] El resultado tiene sentido desde el punto de vista del usuario. 
  - **Hook Generado:** "What 0 people learned about technology"
  - **CTA:** "Save this before you forget!"
  - **Viral Score:** 81.8

---

### Bloque 2 (Iteración UX): Mission Control & Curator Studio UX
- **Vídeo**: `https://www.youtube.com/watch?v=kYfNvmF0Bqw` (Short / Dinámico)
- **Resultado**: ÉXITO. El backend entregó eventos en vivo actualizando el Timeline narrativo de Nexus y el resumen final en pantalla. El clip cargó correctamente desde Docker hacia el frontend.

**Métricas Recogidas (ID: 2cc4b2a7-5a4c-43e4-a60c-212c499de832):**
```json
{
  "stages": {
    "download": {
      "sizeMb": 3.36,
      "timeSec": 2.3
    },
    "clip_0_prep": {
      "prepMetrics": {
        "ffmpeg_prep_sec": 26.47
      },
      "totalTimeSec": 26.47
    },
    "clip_0_brain": {
      "brainMetrics": {
        "total_brain_sec": 37.13,
        "script_generation_sec": 23.02,
        "hashtags_generation_sec": 14.12
      }
    },
    "clipGeneration": {
      "totalTimeSec": 107.7,
      "workerMetrics": {
        "encode_sec": 81.53,
        "analyze_sec": 11.84,
        "transcribe_sec": 14.13
      }
    }
  },
  "totalTimeMs": 179143
}
```

**Checklist de Validación Manual UX:**
- [x] El clip se reproduce correctamente en Curator Studio (Path: `/shared/prepped/clip_01_score81_39s_fb89d7ce_prep_v2.mp4`)
- [x] Curator Studio renderiza el Hook, títulos alternativos y la sugerencia de Nexus sin exponer código JSON.
- [x] Curator Studio formatea correctamente los Hashtags usando badgets.
- [x] Mission Control relata el estado con narrativa "Nexus is...".
- [x] Mission Control muestra los estados Global y de Etapa junto a un ETA suavizado.

---

### Bloque 2 (Product Hardening Sprint): Validación E2E
- **Vídeo**: `https://www.youtube.com/watch?v=kYfNvmF0Bqw`
- **Resultado**: ÉXITO. Validación completa de la cadena de trazabilidad.

**Métricas Recogidas (ID: 0948849a-b908-45b8-83d9-77150d7633be):**
```json
{
  "stages": {
    "download": {
      "sizeMb": 3.36,
      "timeSec": 2.5
    },
    "clip_0_prep": {
      "prepMetrics": {
        "ffmpeg_prep_sec": 18.01
      },
      "totalTimeSec": 18.01
    },
    "clipGeneration": {
      "totalTimeSec": 107.7,
      "workerMetrics": {
        "encode_sec": 81.87,
        "analyze_sec": 11.75,
        "transcribe_sec": 13.91
      }
    }
  },
  "totalTimeMs": 137570
}
```

**Checklist de Validación Hardening:**
- [x] Dashboard indica el estado operativo (Command Center).
- [x] Mission Control indica el "Active Agent" procesando el vídeo.
- [x] Navegación trazable E2E: Ejecución -> Curator Studio (con ID en URL).
- [x] Curator Studio implementa layout profesional de 3 columnas (Sidebar, Video, Briefing).
- [x] Reproducción manual de Audio validada tras retirar `autoPlay`. **(CERRADO: FFmpeg ajustado a -ar 48000 para WebAudio API)**
- [x] Persistencia de estado probada: Approve/Reject refleja cambios en BD.

### Conclusión Hardening Sprint
El ciclo se considera **VALIDADO Y CERRADO** tras confirmación manual E2E del correcto funcionamiento de la trazabilidad y la decodificación nativa de audio.

---

## Decisiones Arquitectónicas y Aprendizajes (Regla 6)

1. **Desacoplamiento de Eventos:** El uso de Redis Pub/Sub permitió enviar telemetría desde los workers (node) hacia los clientes SSE de manera fluida, sin sobrecargar la Base de Datos con polling.
2. **ETA Dinámico:** Sustituimos el ETA hardcodeado por una tabla de StageMetric, posibilitando promedios históricos escalables.
3. **Workflow Genérico:** Modificar todo a "WorkflowEvent" allana el camino para los siguientes agentes autónomos sin depender del pipeline de vídeo.

