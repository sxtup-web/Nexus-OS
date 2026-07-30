# System States vs Mission States

> *Status: Active*
> *Last Updated: 2026-07-30*

Es fundamental diferenciar el estado global de Nexus (Infraestructura) del estado particular de un trabajo en curso (Mission).

## 1. System States (Global OS)

El Sistema Operativo Nexus tiene una salud global independiente de los trabajos.
Se reporta en el **Command Center** (Dashboard) y **Settings**.

- `ONLINE` (Todos los contenedores Docker están UP, API responde).
- `DEGRADED` (La API responde pero un agente asíncrono como *Prep* o *Brain* está Offline).
- `SLEEPING` (Los contenedores pesados están apagados para ahorrar recursos. El backend sigue escuchando).
- `OFFLINE` (El backend Node no responde).

## 2. Mission States (Lifecycle)

Este es el progreso específico de una ejecución (tabla `executions` en base de datos).

- `queued` (En cola BullMQ esperando un Worker libre).
- `active` (Worker asignado. Procesando actualmente).
- `completed` (Worker terminó con éxito, todos los clips fueron generados).
- `failed` (Error fatal que impidió finalizar. Requiere intervención).

## 3. Clip States (Curator Review)

Cada Clip hijo tiene un estado independiente gobernado por el ser humano en *Curator Studio*.

- `pending` (Recién extraído por la IA. Esperando revisión humana).
- `approved` (Validado por el humano. Listo para publicar).
- `rejected` (Descartado por el humano).

## Reglas de Comportamiento
1. Si el System State pasa a `DEGRADED` durante una Misión `active`, la Misión inevitablemente pasará a `failed` cuando el Worker intente contactar al agente caído.
2. Una Misión `completed` nunca cambia su estado. Son los Clips hijos los que cambian de `pending` a `approved` o `rejected`.
