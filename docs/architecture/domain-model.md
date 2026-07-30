# Domain Model

> *Status: Planned*
> *Last Updated: 2026-07-30*

Este documento modela las entidades de datos (Data Entities) fundamentales de Nexus OS y sus relaciones. 
No aborda la arquitectura de sistemas (ver `system-architecture.md`), sino el modelo de dominio en base de datos e interfaz.

## 1. Entidades Principales

### `Project`
El contenedor raíz. Un proyecto es esencialmente una "marca" o "canal".
- **Atributos:** Nombre, Preferencias de Nicho, Directrices de Tono.
- **Relaciones:** Contiene múltiples `Missions`.
- **Propósito:** Separar el contexto de, por ejemplo, los clips para un "Canal de Cocina" de los clips para un "Podcast de Finanzas".

### `Mission` (UI) / `Execution` (Backend)
La unidad de trabajo principal delegada al sistema.
- **Atributos:** ID único (`workflowId`), Estado (Active, Completed, Failed), Input URL, Parámetros (Nicho, Duración), Tiempos (Start, End).
- **Relaciones:** Pertenece a un `Project`. Produce múltiples `Clips`.
- **Propósito:** Agrupar y trazar todo el ciclo de vida del procesamiento de un vídeo.

### `Clip`
El producto atómico resultante. Un fragmento curado extraído del vídeo original.
- **Atributos:** Ruta del vídeo limpio (`prep_v2.mp4`), metadatos técnicos (timestamps, duración), y metadatos del *Brain* (Viral Score, Hooks, Descripción). Estado (Pending, Approved, Rejected).
- **Relaciones:** Pertenece a una única `Execution`.
- **Propósito:** Es la unidad que el usuario interactúa en Curator Studio y la que finalmente se exporta/publica.

## 2. Jerarquía de Propiedad (Traceability Chain)

La trazabilidad en Nexus es estricta. Todo elemento hijo depende incondicionalmente de su padre, permitiendo un contexto claro e inequívoco en toda la UI.

`Project (1)` -> `(N) Mission/Execution (1)` -> `(N) Clip (1)` -> `(1) Marketing Brief (Brain)`

Esta jerarquía garantiza que:
1. Nunca se mezclen clips de distintas ejecuciones en Curator Studio.
2. Nunca se puedan consultar estadísticas globales que no tengan sentido de negocio.
3. Al borrar una ejecución, los clips (y archivos en disco) asociados se expurgan sistemáticamente (Cascading Delete).
