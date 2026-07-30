# ADR-001 — Smart Wake/Sleep para Microservicios Python

**Fecha**: RC1 (2026-07-29, retroactivo al Bloque 1)  
**Estado**: `Aceptado`  
**Autor**: Tech Lead (agente IA)

---

## Contexto

Los microservicios Python (`worker`, `prep`, `brain`) consumen entre 400-600 MB de RAM combinados cuando están en reposo, principalmente por los modelos cargados en memoria (Whisper, Torch). En un entorno de uso personal con una sola máquina, este consumo es significativo cuando no hay trabajos activos.

---

## Decisión

El Backend Node.js gestiona activamente el ciclo de vida de los contenedores Python. Cuando un job entra en la cola BullMQ, el Backend ejecuta `docker start` en los contenedores necesarios antes de enviar solicitudes HTTP. Cuando la cola queda vacía, los contenedores se detienen. Este mecanismo se llama "Smart Wake/Sleep".

---

## Alternativas Consideradas

| Alternativa | Pros | Contras | Razón de descarte |
|---|---|---|---|
| Contenedores siempre activos | Sin delay de arranque | 400-600 MB RAM consumidos permanentemente | Inaceptable en entorno de uso personal |
| Kubernetes HPA | Escalado profesional | Complejidad excesiva para un único nodo | Fuera de alcance para RC1 |
| Lambda/Serverless Python | Sin consumo en reposo | Dependencia de infraestructura cloud, cold starts de 10-30s | Viola el principio de autoalojamiento local |

---

## Consecuencias

**Positivas**:
- Ahorro de 400-600 MB RAM cuando no hay trabajos activos.
- El sistema funciona correctamente en máquinas con poca RAM.

**Negativas / Riesgos**:
- El primer job en la cola sufre un delay de 3-5 segundos mientras los contenedores arrancan.
- Requiere lógica de retry con backoff exponencial en el Backend para no fallar durante el período de arranque.
- El socket Docker (`/var/run/docker.sock`) debe estar montado en el Backend (riesgo de seguridad documentado).

**Documentos actualizados**:
- `docs/ARCHITECTURE.md` (sección Smart Wake/Sleep)
- `docs/MICROSERVICES.md`
- `docs/adr/ADR-001.md` (este documento)

---

## Revisión

Reconsiderar si el proyecto migra a un entorno con recursos abundantes o se adopta Kubernetes para orquestación.
