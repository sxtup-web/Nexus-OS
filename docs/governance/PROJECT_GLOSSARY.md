# PROJECT_GLOSSARY.md — Nexus Studio

> Terminología oficial del proyecto. Toda IA y desarrollador debe usar estos términos exactamente.

---

## Términos del Dominio

**Clip**
Fragmento de vídeo vertical (9:16) de entre 15 y 60 segundos extraído de un vídeo fuente largo. Es la unidad de producción principal de Nexus Studio.

**Execution**
Una ejecución completa del pipeline para procesar un único vídeo fuente (URL de YouTube). Contiene múltiples Clips como resultado. Tiene un estado (`status`) y una etapa (`stage`) para idempotencia.

**Project**
Unidad de organización de trabajo. Agrupa múltiples Executions relacionadas (ej: "Canal de finanzas Q3"). Pertenece a un Workspace.

**Workspace**
Unidad de organización de nivel superior. Agrupa múltiples Projects (ej: "Cliente A"). Un usuario puede tener múltiples Workspaces.

**Pipeline**
Secuencia orquestada de microservicios que transforma una URL de YouTube en clips virales listos para publicar. Flujo: Descarga → Corte → Preparación de audio → Análisis IA.

**Niche**
Categoría temática del contenido (ej: "Finance", "Tech", "Fitness"). Usado por el Brain para generar scripts y hashtags específicos del nicho.

**Viral Score**
Puntuación de 0 a 100 asignada por el Brain (LLM) que estima el potencial viral de un clip basándose en la transcripción, el hook y la estructura del contenido.

---

## Términos de Infraestructura

**Worker**
Microservicio Python (FastAPI) en el puerto 8000. Responsable de descargar vídeos de YouTube (`yt-dlp`) y cortarlos en clips verticales (`FFmpeg`). Genera la transcripción con Whisper.

**Prep**
Microservicio Python (FastAPI) en el puerto 8001. Responsable del procesado de audio: reducción de ruido, ecualización de voz, normalización LUFS.

**Brain**
Microservicio Python (FastAPI) en el puerto 8002. Responsable del análisis de IA: comunica con Ollama para análisis de transcripciones, generación de scripts, hashtags y briefs de producción.

**Ollama**
Servidor de inferencia LLM corriendo en el Host OS (no en un contenedor Docker). Expone la API en `host.docker.internal:11434`. Modelo por defecto: `qwen2.5:1.5b`.

**Backend**
Servicio Node.js + Express en el puerto 4000. Orquesta el pipeline completo: gestiona la API REST, la autenticación JWT, la base de datos (Prisma), la cola de jobs (BullMQ) y el ciclo de vida de los contenedores Python.

**BullMQ**
Librería de gestión de colas Redis para Node.js. Gestiona los jobs de procesado de vídeo de forma asíncrona, con reintentos automáticos y backoff exponencial.

**Checkpoint**
Mecanismo de idempotencia en el pipeline. El campo `stage` de una `Execution` registra la última etapa completada exitosamente (`INIT`, `DOWNLOAD_DONE`, `CLIPS_DONE`, `BRAIN_DONE`). Si un job falla y se reintenta, salta las etapas ya completadas.

**Smart Wake/Sleep**
Comportamiento del Backend que arranca los contenedores Python (`docker start`) cuando hay un job en la cola, y los detiene cuando la cola está vacía. Ahorra recursos en entornos de uso personal o desarrollo.

**Shared Volume**
Volumen Docker `/shared` montado en el Backend, Worker, Prep y Brain. Permite mover archivos de vídeo grandes entre servicios sin transferencia HTTP. Mapeado al directorio `./shared` en el host.

**Factory Net**
Red Docker bridge (`factory_net`, subnet `172.20.0.0/16`) que conecta todos los contenedores de Nexus Studio con IPs fijas asignadas.

---

## Términos de Gestión de Releases

**RC (Release Candidate)**
Versión del sistema que ha superado todos los criterios de validación técnica y operacional. Un RC puede ser promovido a release estable si no aparecen blockers en producción.

**Release Freeze**
Período de congelación del desarrollo de nuevas funcionalidades. Durante un Release Freeze, solo se permiten correcciones de blockers críticos, simplificación y documentación.

**Blocker**
Problema que impide declarar un RC o desplegar a producción. Se clasifica como 🔴 en `KNOWN_ISSUES.md` y tiene prioridad máxima.

**Documentation Debt**
Situación en la que la documentación no refleja el estado real del sistema. Se trata con la misma prioridad que la deuda técnica de código.

**ADR (Architecture Decision Record)**
Documento formal que registra una decisión arquitectónica significativa: su contexto, las alternativas consideradas, la decisión tomada y sus consecuencias.

---

## Términos de Metodología

**Boot Sequence**
El procedimiento oficial de incorporación al proyecto (`AI_BOOT_SEQUENCE.md`). Define exactamente qué leer y en qué orden antes de comenzar a trabajar.

**Production First**
Principio que exige que todo código se escriba asumiendo despliegue en producción desde el primer momento.

**Fuente Única de Verdad (Single Source of Truth)**
Principio que establece que cada pieza de información tiene exactamente un lugar autoritativo en la documentación. Sin duplicaciones.

**Orden de Precedencia**
Jerarquía de documentos definida en `PROJECT_INDEX.md`. Cuando hay contradicciones entre documentos, prevalece el de mayor precedencia.

---

## Términos de Base de Datos

**Cascade Delete**
Comportamiento de PostgreSQL configurado en el schema de Prisma: al eliminar un registro padre (Workspace, Project, Execution), se eliminan automáticamente todos sus registros hijos, preservando la integridad referencial.

**Migration**
Archivo SQL generado por Prisma que registra cambios en el schema de la base de datos. Se aplica automáticamente al arrancar el backend (`prisma migrate deploy`).

---

## Términos de Seguridad

**JWT (JSON Web Token)**
Token de autenticación firmado con `JWT_SECRET`. Se almacena en una cookie `httpOnly` (no accesible desde JavaScript) para prevenir ataques XSS.

**OLLAMA_HOST**
Variable de entorno del servicio `systemd` de Ollama en el Host OS. Debe estar configurada como `0.0.0.0` para que los contenedores Docker puedan conectarse a Ollama vía `host.docker.internal`.
