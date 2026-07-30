# Release Notes — Nexus Studio v1.0.0-rc.1

**Fecha de Release**: 2026-07-29  
**Versión**: v1.0.0-rc.1 (Release Candidate 1)  
**Estado**: ✅ Validado y Cerrado

---

## ¿Qué es Nexus Studio?

Nexus Studio es una plataforma de automatización de producción de video clips virales para redes sociales (TikTok, Instagram Reels, YouTube Shorts). Procesa videos de YouTube, extrae clips optimizados con IA, los prepara con procesamiento de audio y los analiza para maximizar su potencial viral.

---

## Arquitectura del Sistema

```
Frontend (React + Vite)
        │
        ▼
Backend (Node.js + Express + BullMQ)
        │
    ┌───┴────────────┐
    │                │
    ▼                ▼
PostgreSQL         Redis
(Persistencia)  (Cola de Jobs)
                    │
        ┌───────────┼───────────┐
        ▼           ▼           ▼
     Worker        Prep        Brain
   (FFmpeg +     (Audio)   (Ollama IA)
    yt-dlp)
                              │
                              ▼
                        Ollama (Host OS)
                        qwen2.5:1.5b
```

---

## Características Incluidas en RC1

### Pipeline de Producción
- **Descarga de video** desde YouTube con reintentos automáticos (3 intentos, 3 clientes: mweb, tv_embed, android_vr).
- **Detección automática de encoder de hardware** (h264_nvenc → h264_vaapi → h264_qsv → libx264 fallback).
- **Generación inteligente de clips** con detección de silencios, scoring de hooks, y reframing a 9:16.
- **Normalización LUFS** de audio para cumplir estándares de plataformas sociales.
- **Transcripción automática** con Whisper (modelo `tiny`).
- **Análisis de contenido con LLM** (qwen2.5:1.5b vía Ollama) para identificar momentos virales, hooks y CTAs.
- **Extracción de thumbnails** automática del mejor frame.
- **Sistema de Checkpoints**: los jobs interrumpidos se reanudan desde la última etapa completada sin re-descargar.

### Backend y API
- API REST completa con 27 endpoints documentados en `docs/API_REFERENCE.md`.
- Autenticación basada en JWT via cookie httpOnly.
- Sistema de Workspaces y Projects para organización multi-proyecto.
- Sistema de Templates de workflow reutilizables.
- Smart Wake/Sleep de contenedores Python (ahorro de recursos cuando no hay trabajos en cola).
- Sistema de Configuración global via `/api/config`.

### Frontend
- Dashboard con métricas en tiempo real: estado de servicios, executions recientes, estadísticas de clips.
- Editor de workflows con selección de project, template y configuración de parámetros.
- Curator Studio para revisión y aprobación/rechazo de clips generados.
- Insights page con análisis de rendimiento por nicho.
- Settings page para gestión completa de Workspaces, Projects, Servicios y Configuración.
- React Error Boundary global: cualquier crash de componente muestra una pantalla de recuperación elegante.

### Infraestructura
- Docker Compose con 6 servicios orquestados.
- Healthchecks nativos para PostgreSQL y Redis.
- `depends_on: condition: service_healthy` para orden de startup garantizado.
- Log rotation en todos los contenedores (`max-size: 10m`, `max-file: 3`).
- `restart: unless-stopped` en servicios críticos.
- Secretos y credenciales en `.env`, nunca en código fuente o `docker-compose.yml`.
- Sin bind mounts de código fuente en producción (imágenes inmutables).

### Operaciones y SRE
- Scripts operacionales de backup y restore (`scripts/backup.sh`, `scripts/restore.sh`).
- Suite de smoke tests automatizados: Backend (Jest + Supertest) y Frontend (Vitest + React Testing Library).
- Documentación viva: 13 documentos técnicos en `docs/`.
- `PROJECT_STATE.md` como fuente de verdad del proyecto.

---

## Correcciones y Decisiones Técnicas Clave

### Resuelto en esta versión
| Problema | Solución |
|---|---|
| Ollama no alcanzable desde contenedores Docker | Override de systemd en Host OS: `OLLAMA_HOST=0.0.0.0` |
| Estados huérfanos de Executions | `onDelete: Cascade` en Prisma schema |
| Jobs que crasheaban el proceso Node | Try-catch comprehensivo en BullMQ worker con reintento |
| Secrets hardcodeados en código | Extracción completa a `.env` + `.env.example` |
| Mount de código fuente en producción | Removido; Backend usa `node dist/index.js` |
| Dependencia legacy n8n | Eliminada del `docker-compose.yml` |
| Logs sin límite de crecimiento | Log rotation Docker añadida a todos los contenedores |
| Ausencia de healthchecks | Implementados en Postgres y Redis con checks nativos |

---

## Limitaciones Conocidas (Post-RC1)

| Limitación | Impacto | Roadmap |
|---|---|---|
| Sin tests E2E de UI | Bajo-Medio | v1.1 — Playwright |
| Sin Prometheus/Grafana | Bajo | v1.1 — Opcional |
| Código duplicado en microservicios Python (`log`, `detect_encoder`, `enc_params`) | Bajo | v1.1 — Módulo compartido |
| Brain SQLite analítica no integrada al sistema principal | Bajo | v1.1 — Decisión pendiente |
| Sin RBAC multi-usuario | Medio | v1.2 |

---

## Validación RC1

| Criterio | Estado |
|---|---|
| Todos los servicios saludables en producción | ✅ |
| Pipeline E2E completo (Download → Clips → AI) | ✅ |
| Inferencia Ollama funcional desde contenedor | ✅ |
| Smoke tests automatizados pasando | ✅ (4/4 tests) |
| Backup y restore operacionales | ✅ |
| 0 secretos hardcodeados | ✅ |
| Documentación completa | ✅ |
| 0 blockers críticos abiertos | ✅ |

Ver el reporte completo en `docs/releases/RC1_VALIDATION.md`.

---

## Instrucciones de Despliegue

Ver `docs/DEPLOYMENT.md` para instrucciones completas.

**Inicio rápido**:
```bash
cp .env.example .env       # configurar variables
docker compose up -d       # levantar todos los servicios
```

**Requisito de Host OS (Ollama)**:
```bash
sudo mkdir -p /etc/systemd/system/ollama.service.d
echo -e "[Service]\nEnvironment=\"OLLAMA_HOST=0.0.0.0\"" | sudo tee /etc/systemd/system/ollama.service.d/override.conf
sudo systemctl daemon-reload && sudo systemctl restart ollama
```

---

## Próximo Release: Nexus Studio v1.1

El ciclo v1.1 se enfocará en:
1. **Tests E2E** — Playwright para flujos de usuario completos.
2. **Observabilidad** — Integración Prometheus/Grafana (evaluación).
3. **Refactor Python** — Módulo compartido para utilidades duplicadas.
4. **RBAC** — Soporte multi-usuario.

---

*Nexus Studio RC1 — Desarrollado con arquitectura Production First y documentación viva.*
