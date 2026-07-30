# Glosario Oficial de Nexus OS

Este documento define la nomenclatura unificada del proyecto. Cualquier término utilizado en el código, la UI o las discusiones de diseño debe adherirse a estas definiciones para evitar ambigüedad.

| Término | Definición | Contexto |
|---|---|---|
| **Nexus OS** | El sistema en su conjunto. No es una aplicación web, es un *Operating System* especializado en creación de contenido asistido por IA. | Global |
| **Mission** | Una tarea de alto nivel delegada a Nexus (ej. "Analiza este vídeo y extrae 3 clips virales"). Es la abstracción humana de un Workflow técnico. | UX / Conversational |
| **Project** | Un contenedor lógico que agrupa Misiones relacionadas (ej. "Podcast Tech"). Define contextos compartidos (branding, audiencia). | Domain |
| **Execution (Workflow)** | La representación técnica de una Mission. Contiene el estado (`Status`), los tiempos y los resultados técnicos. | Backend / Queue |
| **Clip** | El producto final de una ejecución. Un fragmento de vídeo curado, con un archivo físico (`.mp4`) y metadatos de marketing. | Domain |
| **Agent** | Un microservicio independiente y asíncrono con responsabilidades específicas (ej. Audio Engine, AI Brain) que opera sobre una Mission. | Architecture |
| **Stage** | Una fase específica y lineal dentro de una Execution (ej. `DOWNLOAD`, `PREP`, `BRAIN`). Define el estado de progreso. | Queue / Telemetry |
| **Task** | Una unidad de trabajo técnica atómica procesada por un Agent (ej. "transcribir audio"). Varias Tasks conforman un Stage. | Queue |
| **Mission Control** | El "modo" del sistema (UI) diseñado exclusivamente para monitorizar y auditar misiones en tiempo real. | UX / Telemetry |
| **Curator Studio** | El "modo" del sistema (UI) diseñado como un entorno de revisión no lineal (NLE) para auditar y aprobar/rechazar Clips. | UX |
| **Brain** | El agente especializado en procesamiento de lenguaje natural y estrategia de marketing. | Agents |
| **Prep (Audio Engine)** | El agente especializado en limpieza de audio, normalización LUFS y renderizado (FFmpeg). | Agents |
| **Worker (Node)** | El agente orquestador principal que delega sub-tareas a Prep y Brain y gestiona la descarga de vídeo y la extracción final. | Agents |
| **Handshake** | El contrato explícito donde Nexus propone un *Mission Brief* y el usuario debe aceptarlo para lanzar los recursos técnicos. | UX / Conversational |
