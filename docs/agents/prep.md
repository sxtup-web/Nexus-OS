---
status: Approved
last_updated: 2026-07-30
owner: Data Science Team
related_docs:
  - docs/agents/worker.md
related_adrs:
---

# Agent: Prep (Audio Engine)

El Agente Prep es un microservicio Python cuya única responsabilidad es procesar el audio de los clips para llevarlos a estándares profesionales.

## 1. Arquitectura y Rol

```mermaid
graph LR
    Worker -->|POST /edit| PrepAPI[FastAPI]
    PrepAPI --> FFmpeg
    FFmpeg -->|Filtros Audio| Out[MP4 Mejorado]
    Out -->|Respuesta| Worker
```

## 2. Reglas Normativas

### A. Responsabilidades Técnicas
- **Aislamiento Acústico:** Reducción de ruido utilizando algoritmos integrados (ej. `anlmdn`).
- **Claridad Vocal:** Ecualización forzada para resaltar las frecuencias de la voz humana (2.5kHz).
- **Estandarización LUFS:** Normalización absoluta para que todos los clips tengan el mismo volumen.

### B. Límites del Sistema (Lo que NO hace)
- **NO altera la imagen:** Prep Engine tiene terminantemente prohibido alterar los perfiles de vídeo, recortar o reencuadrar visualmente.
- **NO tiene estado:** Prep es una API `stateless`. Si se reinicia el contenedor, no pierde ninguna información vital porque no guarda nada en base de datos.

## 3. Modelo de Evolución
- **Actual (Implemented):** Utiliza FFmpeg con filtros nativos (`-af`). 
- **Próximo (Planned):** Extraer la lógica de FFmpeg a tareas encoladas dentro de Python (Celery) para evitar bloqueos HTTP si múltiples Workers atacan a Prep a la vez.
- **Visión (Vision):** Implementar modelos de Deep Learning (como Spleeter o Whisper) para aislar voces de música de fondo, convirtiendo a Prep en un verdadero ingeniero de mezcla IA.
