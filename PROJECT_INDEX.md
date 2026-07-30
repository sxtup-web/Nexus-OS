# PROJECT_INDEX.md — Nexus Studio

> Puerta de entrada oficial al repositorio. Léelo primero.
> Para incorporarte al proyecto sigue: `docs/governance/AI_BOOT_SEQUENCE.md`

---

## ¿Qué es Nexus Studio?

Plataforma de automatización para la producción de video clips virales para redes sociales (TikTok, Instagram Reels, YouTube Shorts). Procesa vídeos de YouTube mediante un pipeline de microservicios: descarga, corte, preparación de audio y análisis de IA con LLMs locales.

**Estado actual**: ver `PROJECT_STATE.md`

---

## Mapa del Repositorio

```
/
├── PROJECT_STATE.md          # Única fuente oficial del estado del proyecto
├── PROJECT_INDEX.md          # Este archivo — mapa completo del repo
├── docker-compose.yml        # Orquestación de todos los contenedores
├── .env.example              # Variables de entorno documentadas
│
├── nexus-backend/            # API REST + Orquestador del pipeline
│   ├── src/
│   │   ├── api/              # Express routes + auth
│   │   ├── db/               # Prisma client
│   │   ├── engine/           # Docker manager (Smart Wake/Sleep)
│   │   ├── middleware/       # Auth JWT middleware
│   │   └── queue/            # BullMQ worker (corazón del pipeline)
│   ├── prisma/               # Schema y migraciones de BD
│   └── src/__tests__/        # Smoke tests (Jest + Supertest)
│
├── nexus-frontend/           # UI React + Vite + TypeScript
│   └── src/
│       ├── pages/            # Dashboard, Editor, CuratorStudio, Settings, Insights
│       ├── components/       # ErrorBoundary (global)
│       └── context/          # AuthContext
│
├── worker/                   # Microservicio Python: descarga + FFmpeg
│   ├── worker.py
│   └── Dockerfile
│
├── prep/                     # Microservicio Python: procesado de audio
│   ├── prep.py
│   └── Dockerfile
│
├── brain/                    # Microservicio Python: IA con Ollama
│   ├── brain.py
│   └── Dockerfile
│
├── scripts/                  # Scripts operacionales SRE
│   ├── backup.sh
│   └── restore.sh
│
├── shared/                   # Volumen compartido entre contenedores (vídeos)
│
└── docs/                     # Toda la documentación técnica
    ├── governance/           # Metodología, procesos, políticas
    │   ├── PRODUCT_VISION.md
    │   ├── AI_PRODUCT_PRINCIPLES.md
    │   ├── USER_EXPERIENCE_GUIDE.md
    │   ├── PROJECT_CONSTITUTION.md
    │   ├── PROJECT_LIFECYCLE.md
    │   ├── PROJECT_PLAYBOOK.md
    │   ├── AI_BOOT_SEQUENCE.md
    │   ├── AI_OPERATIONS_MANUAL.md
    │   ├── PROJECT_GLOSSARY.md
    │   └── METHODOLOGY_DECISIONS.md
    ├── adr/                  # Architecture Decision Records
    ├── releases/             # Notas de release por versión
    ├── ARCHITECTURE.md
    ├── API_REFERENCE.md
    ├── DATABASE.md
    ├── DEPLOYMENT.md
    ├── TESTING.md
    ├── AI_PIPELINE.md
    ├── MICROSERVICES.md
    ├── CHANGELOG.md
    ├── ROADMAP.md
    ├── KNOWN_ISSUES.md
    ├── HANDOFF.md
    └── releases/RC1_VALIDATION.md
```

---

## Microservicios

| Servicio | Puerto | Tecnología | Responsabilidad |
|---|---|---|---|
| `nexus-backend` | 4000 | Node.js + Express + BullMQ | API REST, autenticación, orquestación del pipeline |
| `nexus-postgres` | 5432 | PostgreSQL 15 | Persistencia principal (Prisma ORM) |
| `nexus-redis` | 6379 | Redis 7 | Cola de jobs BullMQ |
| `worker` | 8000 | Python + FastAPI + FFmpeg | Descarga YouTube, corte de clips |
| `prep` | 8001 | Python + FastAPI + FFmpeg | Procesado y normalización de audio |
| `brain` | 8002 | Python + FastAPI | Análisis LLM vía Ollama |
| `ollama` | 11434 | Host OS (systemd) | Inferencia local de LLM (qwen2.5:1.5b) |

---

## Pipeline Completo

```
Usuario → Frontend (React)
             │
             ▼
     Backend API (/api/executions POST)
             │
             ▼
     BullMQ Queue (Redis)
             │
             ▼
     Backend Queue Worker (worker.ts)
             │
        ┌────┤ Smart Wake: arranca contenedores Python
             │
    ┌────────┼─────────────┐
    ▼        ▼             ▼
  Worker   Worker       Worker
 /download /generate-  /transcribe
           clips
    │
    ▼
  Prep /prep-clip (audio normalization)
    │
    ▼
  Brain /analyze-transcript (Ollama LLM)
  Brain /brief (Ollama LLM)
    │
    ▼
  Backend → Prisma → PostgreSQL
  (actualiza Execution + Clip records)
    │
    ▼
  Frontend → CuratorStudio (review clips)
```

---

## Flujo de Datos

- **Vídeos grandes**: se mueven vía volumen `/shared` (no HTTP) entre Worker, Prep y Backend.
- **Metadatos y resultados**: se persisten en PostgreSQL via Prisma.
- **Jobs**: se encolan en Redis via BullMQ. Son idempotentes (campo `stage` en `Execution`).
- **Autenticación**: JWT en cookie httpOnly. Un único usuario admin.

---

## Dependencias entre Módulos

```
Frontend
  └── depends on → Backend API (REST HTTP)

Backend
  ├── depends on → PostgreSQL (Prisma)
  ├── depends on → Redis (BullMQ)
  ├── depends on → Worker (HTTP /download, /generate-clips)
  ├── depends on → Prep (HTTP /prep-clip)
  └── depends on → Brain (HTTP /brief, /analyze-transcript)

Worker
  └── reads/writes → /shared volume

Prep
  └── reads/writes → /shared volume

Brain
  └── depends on → Ollama (host.docker.internal:11434)
```

---

## Tecnologías Clave

| Categoría | Tecnología | Versión |
|---|---|---|
| Runtime Backend | Node.js | 20 LTS |
| Framework Backend | Express | 5 |
| ORM | Prisma | 7 |
| Queue | BullMQ | 5 |
| Runtime Python | Python | 3.11 |
| Framework Python | FastAPI | latest |
| Video | FFmpeg | latest (contenedor) |
| Descarga | yt-dlp | latest |
| ML / Whisper | openai-whisper + torch | latest |
| LLM | Ollama (qwen2.5:1.5b) | local |
| Frontend | React + Vite + TypeScript | 19 / 6 / 5 |
| DB | PostgreSQL | 15 |
| Cache/Queue | Redis | 7 |
| Contenedores | Docker + Docker Compose | latest |

---

## Orden de Precedencia Documental

Cuando existan contradicciones entre documentos, prevalece el de mayor precedencia:

1. `PROJECT_STATE.md` — Estado actual del sistema
2. `docs/governance/PROJECT_CONSTITUTION.md` — Principios permanentes
3. `docs/governance/AI_BOOT_SEQUENCE.md` — Procedimiento de incorporación
4. `docs/governance/PROJECT_LIFECYCLE.md` — Fases del proyecto
5. `docs/governance/PROJECT_PLAYBOOK.md` — Manual de incidentes y contingencias
6. `docs/governance/AI_OPERATIONS_MANUAL.md` — Cómo trabajar sobre el proyecto
7. `docs/HANDOFF.md` — Contexto de transición activo
8. `docs/adr/` — Decisiones arquitectónicas formales
9. `docs/ARCHITECTURE.md` — Arquitectura técnica
10. `docs/ROADMAP.md` — Próximos pasos
11. `docs/CHANGELOG.md` — Historial de cambios
12. `docs/KNOWN_ISSUES.md` — Problemas conocidos
13. `docs/DEPLOYMENT.md` — Guía de despliegue
14. `docs/TESTING.md` — Estrategia de testing
15. `docs/releases/` — Notas de release históricas

---

## Documentos de Referencia Rápida

| Necesitas saber... | Lee... |
|---|---|
| Visión oficial del producto | `docs/governance/PRODUCT_VISION.md` |
| Principios de Inteligencia Artificial | `docs/governance/AI_PRODUCT_PRINCIPLES.md` |
| Guía de Experiencia de Usuario (UX) | `docs/governance/USER_EXPERIENCE_GUIDE.md` |
| Estado actual del proyecto | `PROJECT_STATE.md` |
| Cómo incorporarte como IA nueva | `docs/governance/AI_BOOT_SEQUENCE.md` |
| Qué hacer si hay un incidente/fallo | `docs/governance/PROJECT_PLAYBOOK.md` |
| Entender las fases (Alpha, Beta, RC) | `docs/governance/PROJECT_LIFECYCLE.md` |
| Cómo trabajar correctamente | `docs/governance/AI_OPERATIONS_MANUAL.md` |
| Principios no negociables | `docs/governance/PROJECT_CONSTITUTION.md` |
| Qué hay que hacer a continuación | `docs/HANDOFF.md` + `docs/ROADMAP.md` |
| Por qué se tomó una decisión | `docs/adr/` |
| Cómo desplegar | `docs/DEPLOYMENT.md` |
| Cómo correr los tests | `docs/TESTING.md` |
| La API completa | `docs/API_REFERENCE.md` |
| La base de datos | `docs/DATABASE.md` |
| El pipeline de IA | `docs/AI_PIPELINE.md` |
| Problemas conocidos | `docs/KNOWN_ISSUES.md` |
| Vocabulario del proyecto | `docs/governance/PROJECT_GLOSSARY.md` |
