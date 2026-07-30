# ADR-002 — BullMQ + Redis para Orquestación del Pipeline

**Fecha**: RC1 (2026-07-29, retroactivo al Bloque 1)  
**Estado**: `Aceptado`  
**Autor**: Tech Lead (agente IA)

---

## Contexto

El procesado de vídeo (descarga + corte + audio + IA) puede tardar entre 2 y 15 minutos por vídeo. Una arquitectura basada en solicitudes HTTP síncronas desde el Frontend causaría timeouts, pérdida de estado y una experiencia de usuario inaceptable.

---

## Decisión

Usar BullMQ (librería de colas Redis para Node.js) para gestionar el pipeline de procesado de forma asíncrona. El Frontend envía la URL y el Backend retorna inmediatamente un `executionId`. El Frontend hace polling del estado via `GET /api/executions/:id`. El procesado ocurre en background sin bloquear el hilo HTTP.

---

## Alternativas Consideradas

| Alternativa | Pros | Contras | Razón de descarte |
|---|---|---|---|
| HTTP síncrono largo (long polling) | Simple | Timeouts, sin retry, sin persistencia | No viable para >30s |
| n8n (orquestador visual) | Visual, sin código | Complejidad de infra, consumo RAM, debugging difícil | Removido en Bloque 3 |
| Celery (Python) | Maduro, nativo Python | Requiere mover orchestración al stack Python | Separación de responsabilidades peor |
| WebSockets + cola in-memory | Real-time | Sin persistencia, pérdida de estado en reinicio | Viola el principio de idempotencia |

---

## Consecuencias

**Positivas**:
- El Frontend no bloquea esperando el procesado.
- Los jobs son persistentes: sobreviven reinicios del Backend.
- BullMQ gestiona reintentos automáticos con `attempts: 3` y `backoff: exponential`.
- El campo `stage` en `Execution` permite checkpointing: jobs interrumpidos se reanudan desde la última etapa.

**Negativas / Riesgos**:
- Complejidad adicional: Redis es ahora una dependencia crítica de infraestructura.
- Si Redis cae, los jobs no pueden encolarse ni procesarse (mitigado con healthcheck y `depends_on`).
- El polling desde el Frontend genera solicitudes periódicas al Backend.

**Documentos actualizados**:
- `docs/ARCHITECTURE.md`
- `docs/DATABASE.md` (campo `stage` y `status`)
- `docs/adr/ADR-002.md` (este documento)
