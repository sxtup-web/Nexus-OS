---
status: In Progress
last_updated: 2026-07-30
owner: Product Architecture Team
related_docs:
  - docs/architecture/domain-model.md
  - docs/product/mission-lifecycle.md
related_adrs:
  - docs/decisions/ADR-002-URL-trust-policy.md
---

# Capability: Create Mission

Este documento es la especificación de ingeniería normativa para la capacidad "Crear una Misión". Define el ciclo completo desde la intención del usuario hasta el encolamiento técnico en el orquestador.

---

## 1. Objetivo
- **Qué resuelve:** Traduce lenguaje natural en un contrato ejecutable (`Mission Brief`) orquestando inferencia de IA y validación de infraestructura, sin abrumar al usuario con formularios técnicos.
- **Qué valor aporta:** Automatiza el 90% de la configuración de un trabajo de edición.
- **Qué NO intenta resolver:** No ejecuta procesamiento de vídeo (FFmpeg) ni gestiona la revisión final de clips. Termina exactamente cuando el trabajo entra en la cola (BullMQ).

## 2. Actores y Responsabilidades
- **Director (Usuario):** Proporciona la intención, evalúa el Handshake y confirma.
- **Editor Studio (UX):** Gestiona el contexto de la sesión, bloquea el input durante el procesamiento y renderiza el Mission Brief.
- **Backend (API / Router):** API Gateway. Enruta peticiones, maneja persistencia, orquesta errores y valida el State Machine.
- **Brain (AI Engine):** Evalúa el NLP, extrae el JSON (Intent Parsing) y propone la estrategia de edición (Strategic Planning) junto con un nivel de confianza (`Confidence`).
- **Mission Control (UI):** Actor pasivo en esta capacidad. Solo recibe al usuario tras el Handoff.

## 3. Entradas (Inputs)
- **Información aceptada:** Texto natural.
- **Formatos:** `application/json` (`{ "intent": "string", "contextId": "uuid" }`).
- **Campos Obligatorios (Inferidos o explícitos):** URL de vídeo válido, Objetivo (Plataforma o Nicho).
- **Campos Opcionales:** Duración deseada, número de clips, tono.
- **Qué puede inferirse:** Si pide "TikTok", se infiere duración `< 60s` y ratio `9:16`. Si no indica cantidad, se asume `3` por defecto.
- **Qué NUNCA debe inferirse:** La URL de origen. Nunca se inventa.

## 4. Salidas (Outputs)
- **Mission Brief:** Objeto JSON validado y estructurado.
- **Workflow:** Un registro UUID en PostgreSQL (tabla `executions`) y en Redis (BullMQ).
- **Clarificaciones:** Mensajes de texto estructurados pidiendo datos faltantes al usuario.
- **Eventos:** SSE push event `mission.queued`.

## 5. State Machine Completa (Backend & UI)

| Origen | Evento | Destino | Condición | Rollback / Fallo |
|---|---|---|---|---|
| `DRAFT` | User submits intent | `ANALYZING` | Input no vacío. | Vuelve a `DRAFT` si input vacío. |
| `ANALYZING` | Brain API Response | `PLANNING` | HTTP 200 de Brain. | Vuelve a `DRAFT` con mensaje de error si Brain 503 o Timeout. |
| `PLANNING` | Strategy Compiled | `READY` | Confidence > 85% | Si < 50%, retrocede a `DRAFT` y lanza `ClarificationRequest`. |
| `READY` | User clicks Launch | `CONFIRMED` | Payload Brief intacto. | Ninguno. El usuario puede volver a `DRAFT` manualmente. |
| `CONFIRMED` | DB Insert & Enqueue | `QUEUED` | PostgreSQL OK y Redis OK. | Si Redis falla, borra registro DB (Transacción). Devuelve a `READY`. |

## 6. Casos Felices (Happy Path)
1. **Input:** *"Saca 3 clips sobre IA de este vídeo: [URL]"*
2. **Brain:** Infiere todo. Confidence 95%.
3. **UI:** Muestra Mission Brief detallado.
4. **Input:** Usuario hace clic en "Launch".
5. **Backend:** Guarda en BD, mete a BullMQ, devuelve UUID.
6. **UI:** Handoff automático a `/mission-control?workflowId=UUID`.

## 7. Casos Límite (Edge Cases)
- **URL inválida:** Brain detecta que no es URL de vídeo. Confidence 10%. Retorna `Draft` con aclaración.
- **Vídeo Privado:** El validador previo al Brain verifica metadatos de YouTube. Falla rápido (400 Bad Request) antes de gastar GPU.
- **Brain sin respuesta / Timeout (>15s):** El frontend interrumpe, pasa a `Draft` y ofrece el "Formulario de Configuración Manual" (Fallback).
- **Ambigüedad ("Corta esto [URL]"):** Brain devuelve Confidence 60% (Falta plataforma). Avanza a `READY`, pero el selector de plataforma en la UI parpadea exigiendo selección manual obligatoria.
- **Redis Caído en Confirmed:** HTTP 500. UI muestra error amigable ("Infrastructure error. Retrying...") y mantiene el botón Launch habilitado.

## 8. Reglas de Negocio
- Toda misión requiere una validación del `Mission Brief` antes del estado `QUEUED`.
- Un `Mission Brief` es inmutable tras pasar a `CONFIRMED`. Cualquier edición posterior requiere cancelar y clonar la misión.
- Toda misión generada desde el Editor se asocia al proyecto "Default" si no hay contexto de proyecto activo.

## 9. Contratos y APIs (Schemas)

**POST /api/chat/intent**
Request: `{ "intent": "Quiero clips de [URL]", "contextHistory": [] }`
Response:
```json
{
  "status": "ready", // or "clarify"
  "confidence": 92,
  "brief": {
    "url": "https://...",
    "platform": "tiktok",
    "count": 3,
    "strategy": "Priorizaré momentos educativos con hooks agresivos...",
    "estimatedComputeTimeSec": 120
  }
}
```

## 10. Eventos (Telemetría)
- **Produce:** `intent.analyzing`, `brief.generated`, `mission.queued`.
- **Consumo:** Solo el cliente React (vía SSE) para actualizar UI.
- **Garantías:** Eventos *At-most-once* (Telemetría efímera). Si se pierde un SSE de "analyzing", el polling de fallback en React (React Query) lo resincronizará.

## 11. Persistencia
- **PostgreSQL:** Guarda el registro final de `Execution` (UUID, URL, Status) y el `Mission Brief` completo en una columna JSONB.
- **Redis (Memoria):** Guarda el Job en la cola de BullMQ.
- **Efímero:** El historial del chat ("Quiero clips..."). Se descarta tras el Handoff. No se guarda.

## 12. Observabilidad
- **Logs Backend:** Se loguea el inicio de `POST /api/chat/intent`, latencia del LLM en milisegundos, y tamaño del JSON resultante.
- **Métricas:** Tasa de éxito del Handshake (Cuántos usuarios pulsan Launch vs cuántos cancelan). Tiempo medio en estado `ANALYZING`.

## 13. Seguridad y Límites (Security)
- **Sanitización:** Validar estáticamente con regex que la URL sea un dominio permitido (YouTube, Twitch) antes de invocar a `yt-dlp` o Llama3. Protege contra inyecciones SSRF.
- **Rate Limits:** Máximo 5 intentos de `POST /api/chat/intent` por minuto por IP para evitar abuso de la GPU (LLM).

## 14. Performance
- **Objetivos de Latencia:** La respuesta del Brain (LLM) debe tardar menos de 3.0 segundos (streaming) o 5.0 segundos (bulk).
- **Timeouts:** 8 segundos de timeout estricto para `POST /api/chat/intent`.

## 15. Escalabilidad
- Si hay **múltiples usuarios**, la llamada al LLM (Brain) se convertirá en un cuello de botella.
- **Evolución:** Mover el *Intent Parsing* a una cola propia o utilizar proveedores API (Groq, OpenAI) para aligerar la GPU local en picos de demanda.

## 16. Riesgos Conocidos y Deuda Técnica
- **Riesgo:** Llama 3 local en GPU modesta puede alucinar o devolver JSON malformado.
- **Mitigación (Deuda Técnica aceptada):** Se usa Regex estricta en el Backend para parsear la respuesta del LLM aunque incluya texto extra antes o después de los brackets `{ }`.

## 17. Futuras Extensiones
- **Multi-URL:** El schema del `Mission Brief` permite que el campo `url` cambie a un array `sources: []` sin romper el backend actual.
- **Memoria de Usuario:** En el futuro, enviar un `userId` en el Intent permitirá a Brain recordar preferencias (ej. "Siempre quiero 9:16").

## 18. Criterios de Aceptación (Verificables E2E)
- [x] **Hito 1 ✅** Input con URL → `confidence > 50`, `status: ready`, Brief estructurado.
- [x] **Hito 1 ✅** Input sin URL → `confidence ≤ 40`, `status: clarify`, mensaje de aclaración.
- [x] **Hito 1 ✅** Input vacío → rechazado en Node (sin llamar al Brain).
- [x] **Hito 2 ✅** El Backend genera el Mission Brief completo (plataforma, duración, estrategia real, estimación de tiempo). Validado con `test_intent.sh`.
- [ ] **Hito 3** El Frontend muestra una *MissionBriefCard* (no un globo de chat) cuando `status == ready`.
- [ ] **Hito 4** Hacer clic en `[Launch Mission]` crea job en Redis, inserta en Postgres y redirige a `/mission-control?workflowId=X`.
- [ ] **Hito 5** El Worker recoge el Job con el JSON del Mission Brief exactamente igual a como se validó en UI.

---

## 19. Registro de Implementación

### Hito 1 — Intent Parsing (Brain ↔ Backend)
**Estado:** ✅ Implementado y Validado  
**Fecha de cierre:** 2026-07-30  
**Validado por:** Director del Producto (ejecución personal de `scripts/test_intent.sh`)  
**Evidencia:** 3 Passed / 0 Failed

#### Decisiones técnicas tomadas
1. **URL exclusivamente por regex del input del usuario.** La URL propuesta por el LLM en `brief.url` se descarta siempre. Documentado en `ADR-002-URL-trust-policy.md`.
2. **Timeout extendido a 120s.** `qwen2.5:1.5b` tarda entre 4-28s caliente y hasta 90s en cold start. El timeout por defecto de 30s era insuficiente.
3. **Herramienta de validación oficial creada:** `scripts/test_intent.sh` — reproducible desde cero, sin dependencias globales, con exit codes para CI/CD.

#### Riesgos abiertos (a abordar en hitos siguientes)
| Riesgo | Severidad | Hito donde se aborda |
|---|---|---|
| `qwen2.5:1.5b` genera texto template en `strategy` en lugar de estrategia real | Media | Hito 2 (ajuste de prompt) |
| `platform` devuelve siempre `"tiktok/shorts/reels/unknown"` en lugar de inferir correctamente | Media | Hito 2 (ajuste de prompt) |
| Latencia alta (20-28s) en modelo semi-frío; inaceptable para UX de producción | Alta | Hito 3 (streaming SSE o fallback a provider cloud) |

### Hito 2 — Domain Layer y Application Layer (Brief Enrichment)
**Estado:** ✅ Implementado y Validado  
**Fecha de cierre:** 2026-07-30  
**Validado por:** Ejecución de `scripts/test_intent.sh`  

#### Decisiones técnicas tomadas
1. **Unificación de Pruebas (DoD):** El script `scripts/test_brief.sh` se descartó. Toda la validación del flujo conversacional (Intención -> Brief) se consolidó en `scripts/test_intent.sh` como fuente única de verdad.
2. **Heuristic Isolation (ADR-003):** Se eliminó la responsabilidad del LLM de decidir configuraciones de exportación (ej. Aspect Ratio). Se implementó un validador en la capa de Aplicación que mapea los tipos del Dominio, utilizando la heurística determinista `PlatformConfig.ts` como fallback seguro.
3. **Fallback para "unknown":** Se estableció que cuando la plataforma es ambigua (`unknown`), el fallback por defecto será `16:9` (`youtube`).
4. **Validaciones centralizadas de límites:** Se implementó `shared/limits.json` como única fuente de verdad para los límites de duración (`min_duration`, `max_duration`), garantizando que Node.js y el Worker aplican las mismas reglas de forma simétrica.
