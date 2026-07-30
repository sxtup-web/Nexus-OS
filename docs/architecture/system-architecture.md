# System Architecture

> *Status: Active*
> *Last Updated: 2026-07-30*

Este documento describe la topología global de **Nexus OS**. Explica cómo interactúan el cliente web, la API central y los agentes asíncronos.

## Topología Global

La arquitectura de Nexus se compone de tres anillos principales:

### 1. El Anillo de UI (Frontend / React)
- **Tecnología:** Vite, React, TypeScript.
- **Responsabilidad:** Renderizar los modos de trabajo del OS (Editor, Mission Control, Curator, Dashboard).
- **Consumo:** Llama a la API REST (Backend) para persistencia e inicio de misiones, y consume el stream Server-Sent Events (SSE) para telemetría en vivo.

### 2. El Anillo de Orquestación (Nexus Backend / API)
- **Tecnología:** Node.js, Express, Prisma (PostgreSQL).
- **Responsabilidad:** 
  1. Actúa como el único punto de entrada de la UI (API Gateway).
  2. Gestiona el ciclo de vida de la Base de Datos (Source of Truth persistente).
  3. Desacopla y orquesta a los trabajadores pesados enviando las misiones a una cola Redis (BullMQ).
  4. Mantiene canales SSE abiertos con los clientes de React.

### 3. El Anillo de Agentes (Microservicios)
- **Tecnología:** Docker Compose (Node, Python).
- **Responsabilidad:** Procesamiento bruto. Se componen de:
  - **Worker (Node):** Extrae de la cola, coordina FFmpeg y hace peticiones HTTP a los sub-agentes (Prep y Brain). Emite el progreso hacia un canal Redis Pub/Sub.
  - **Prep (Python Audio Engine):** Recibe comandos HTTP puros. Su única responsabilidad es ejecutar `prep.py`, filtrar ruido y ajustar LUFS. No sabe qué es una "Misión", solo recibe un "MP4" y devuelve un "MP4 prepped".
  - **Brain (Python AI Engine):** Recibe subtítulos o contextos, habla con Ollama (LLM) y devuelve objetos JSON estructurados (Hooks, Viral Score).

## Diagrama de Flujo (Lanzamiento de Misión)

1. `UI` -> envía `POST /executions` al `Backend`.
2. `Backend` -> guarda en `PostgreSQL` y encola en `Redis (BullMQ)`.
3. `UI` -> Redirige a `Mission Control` y se suscribe al endpoint `GET /events`.
4. `Worker` -> Saca el trabajo de la cola. Empieza a descargar.
5. `Worker` -> Envía telemetría a `Redis (Pub/Sub)`.
6. `Backend` -> Escucha el Pub/Sub de Redis y hace "broadcast" de ese JSON a todos los clientes SSE conectados.
7. `Worker` -> Solicita limpieza de audio a `Prep API` (Docker internal).
8. `Worker` -> Solicita copys a `Brain API` (Docker internal).
9. `Worker` -> Guarda estado "Completed" en BD, fin del proceso.

## Filosofía de Diseño
- **Alta Cohesión, Bajo Acoplamiento:** Ningún agente de Python tiene conexión a la Base de Datos de PostgreSQL. Si la estructura de la base de datos cambia, Prep y Brain no se ven afectados en absoluto.
- **Tolerancia a fallos:** El sistema no crashea si Ollama está caído. El Worker simplemente marca la misión como fallida e informa a la UI para que el humano intervenga.
