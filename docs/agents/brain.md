---
status: Approved
last_updated: 2026-07-30
owner: AI Strategy Team
related_docs:
  - docs/agents/worker.md
  - docs/architecture/domain-model.md
related_adrs:
---

# Agent: Brain (AI Engine)

El Agente Brain es la mente estratégica. Es un microservicio encargado exclusivamente del Procesamiento de Lenguaje Natural (NLP) y de la evaluación semántica del contenido.

## 1. Arquitectura y Rol

```mermaid
graph LR
    Worker -->|Envía Transcripción| BrainAPI[FastAPI]
    BrainAPI -->|Prompt| LLM[Ollama Local]
    LLM -->|Texto crudo| Parser[JSON Parser]
    Parser -->|Briefing Estructurado| Worker
```

## 2. Reglas Normativas

### A. Responsabilidades Técnicas
- **Redacción de Marketing:** Generación de Ganchos (Hooks) virales, descripciones para redes sociales y sugerencias de hashtags.
- **Puntuación de Contenido (Viral Score):** Evaluación heurística del texto para determinar la probabilidad de retención de audiencia.

### B. Límites del Sistema (Lo que NO hace)
- **NO corta vídeo:** Brain nunca interactúa con archivos de vídeo (`.mp4`). Todo su análisis se realiza estrictamente sobre la transcripción (texto plano).
- **NO toma decisiones operativas:** Brain propone el `Viral Score`, pero es el Worker o el Usuario quien decide qué hacer con el clip basándose en esa nota.

## 3. Modelo de Evolución
- **Actual (Implemented):** Conexión directa contra Ollama (modelo Llama 3) vía HTTP.
- **Próximo (Planned):** Implementar fallback a proveedores cloud (OpenAI, Anthropic) si el modelo local no responde o no da la calidad mínima.
- **Visión (Vision):** Convertir el Brain en un evaluador multi-modal. En lugar de leer solo el texto, analizará fotogramas clave del vídeo para puntuar la expresividad del rostro y el dinamismo visual.
