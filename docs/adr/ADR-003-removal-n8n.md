# ADR-003 — Eliminación de n8n como Orquestador Visual

**Fecha**: Bloque 3 (RC1)  
**Estado**: `Aceptado`  
**Autor**: Tech Lead (agente IA)

---

## Contexto

La arquitectura original usaba n8n (orquestador visual de workflows) para coordinar el pipeline de clips. Esto añadía una dependencia de ~400 MB extra en Docker, complejidad de configuración y dificultad de debugging al tener lógica de orquestación fuera del código.

---

## Decisión

Eliminar n8n del `docker-compose.yml` y de la arquitectura. El pipeline es estrictamente lineal (Download → Clips → Prep → Brain) y no necesita un orquestador visual. El Backend Node.js con BullMQ gestiona la secuencia directamente en `queue/worker.ts`.

---

## Alternativas Consideradas

| Alternativa | Pros | Contras | Razón de descarte |
|---|---|---|---|
| Mantener n8n | Orquestación visual sin código | +400MB RAM, debugging complejo, pipeline lineal no lo justifica | Complejidad sin beneficio |
| Migrar a Apache Airflow | Profesional, DAGs | Complejidad excesiva para un pipeline lineal | Fuera de alcance |

---

## Consecuencias

**Positivas**:
- -400 MB de RAM en el stack.
- El pipeline vive completamente en el código (`queue/worker.ts`), lo que facilita debugging y testing.
- Reducción de la complejidad de `docker-compose.yml`.

**Negativas / Riesgos**:
- Si el pipeline necesita en el futuro ramas condicionales complejas, el código de `worker.ts` se volverá más difícil de mantener.
- Pérdida de la visualización gráfica del flujo (bajo impacto dado que el pipeline es lineal).

**Documentos actualizados**:
- `docker-compose.yml` (eliminado servicio n8n)
- `docs/ARCHITECTURE.md`
- `docs/CHANGELOG.md`
- `docs/adr/ADR-003.md` (este documento)
