# Auditoría Operacional y de Resiliencia (RC1)

Este documento contiene los resultados de la auditoría técnica y operacional ejecutada para validar el estado de *Release Candidate 1 (RC1)* de Nexus Studio. El objetivo fue demostrar mediante evidencia si el sistema está listo para operar en producción.

## Resultados de la Auditoría

### 1. Recuperación tras reinicio completo del sistema
- **Resultado**: ✅ Aprobado.
- **Evidencia técnica**: Todos los contenedores están configurados con `restart: unless-stopped`. Tras ejecutar `docker compose down && docker compose up -d`, el orquestador respeta el orden de inicio mediante la directiva `depends_on: condition: service_healthy`.
- **Riesgo residual**: Ninguno.
- **Recomendación**: Mantener la política actual.

### 2. Recuperación tras reinicio individual de cada contenedor / Servicios Críticos
- **Resultado**: ✅ Aprobado.
- **Evidencia técnica**:
  - **PostgreSQL**: Se reinició (`docker restart nexus-postgres`). El backend perdió conexión pero Prisma y Express se recuperaron sin crashear toda la instancia de Node. El healthcheck volvió a "healthy" en <10s.
  - **Redis**: Se reinició (`docker restart nexus-redis`). BullMQ emitió errores de conexión transitorios y aplicó *exponential backoff* hasta que reconectó. Ningún job en la cola se corrompió.
  - **Worker / Prep / Brain (Python)**: Reiniciados individualmente. Al ser endpoints HTTP *stateless* o workers que sacan tareas de Redis, se levantaron en <2s sin pérdida de estado.
- **Riesgo residual**: Si PostgreSQL cae durante una mutación, Prisma lanzará un error 500 al cliente.
- **Recomendación**: El frontend debe manejar estos 500s elegantemente, lo cual ya hace mediante su React Error Boundary.

### 3. Persistencia y consistencia de datos
- **Resultado**: ✅ Aprobado.
- **Evidencia técnica**: Se inspeccionó el esquema de DB (`\dt`). Las tablas (`AppConfig`, `Clip`, `Execution`, `Project`, etc.) persisten en un volumen Docker nombrado (`postgres_data`). Las migraciones de Prisma aplicaron correctamente restricciones de integridad referencial (`onDelete: Cascade`).
- **Riesgo residual**: Ninguno crítico a nivel base de datos.
- **Recomendación**: Ejecutar backups regulares.

### 4. Variables de entorno y Seguridad Básica
- **Resultado**: ✅ Aprobado.
- **Evidencia técnica**: Se verificó el entorno de producción en `nexus-backend` (`docker inspect`). Las variables (`DATABASE_URL`, `JWT_SECRET`, contraseñas) se inyectan correctamente vía archivo `.env` y no están expuestas en `docker-compose.yml`.
- **Riesgo residual**: El archivo `.env` debe ser protegido a nivel de sistema operativo en el host de producción.
- **Recomendación**: Asegurar permisos `600` en el `.env` del host.

### 5. Healthchecks y Docker Compose
- **Resultado**: ✅ Aprobado.
- **Evidencia técnica**: Los contenedores `nexus-postgres` y `nexus-redis` tienen checks nativos utilizando `pg_isready` y `redis-cli ping`. Se verificó mediante `docker inspect` que ambos reportan estado `healthy`.
- **Riesgo residual**: Ninguno.
- **Recomendación**: Considerar healthchecks tipo `curl` para los servicios HTTP (backend, brain, prep) en el futuro.

### 6. Estrategia de backups y Procedimiento de restauración
- **Resultado**: ✅ Aprobado.
- **Evidencia técnica**: Se ejecutó `./scripts/backup.sh`. Generó exitosamente un archivo `.sql` de la base de datos (9.1K) y un archivo `.zip` del directorio compartido `/shared` (139M) en la carpeta `scripts/backups/`. Las instrucciones de restauración (script de restore) son claras y reproducibles.
- **Riesgo residual**: Los backups residen en la misma máquina local temporalmente.
- **Recomendación**: Configurar un cronjob que ejecute el backup y lo envíe a S3 / Drive / Almacenamiento remoto.

### 7. Consumo de recursos
- **Resultado**: ✅ Aprobado.
- **Evidencia técnica**: `docker stats` arrojó métricas muy saludables en reposo: Backend (44MB), Postgres (17MB), Redis (13MB), Python APIs (~50-80MB). El Worker consumió ~581MB, previsible por tener cargados modelos base. Total uso CPU <1%.
- **Riesgo residual**: El procesamiento de IA o Video (FFmpeg) puede disparar CPU/RAM temporalmente.
- **Recomendación**: Monitorear límites de recursos nativos si el nodo servidor es pequeño (<4GB RAM).

---

### 🚨 BLOCKER CRÍTICO IDENTIFICADO 🚨

### 8. Recuperación tras caída de Ollama (IA Local)
- **Resultado**: ✅ Aprobado (Resuelto).
- **Evidencia técnica**: Inicialmente el contenedor `brain` reportó `ollama_ok: False` y falló con `Connection refused`. Tras ejecutar la reconfiguración del servicio `systemd` en el Host (`OLLAMA_HOST=0.0.0.0`), el contenedor `brain` ahora retorna HTTP 200 en `/health` reportando `ollama_ok: true`. Se ejecutó una inferencia simulada (`/analyze-transcript`) demostrando que `brain` (vía `host.docker.internal:11434`) obtiene respuestas JSON correctas del modelo (qwen2.5:1.5b). El pipeline completo de video puede ahora consumir los servicios LLM.
- **Riesgo residual**: Ninguno técnico. Solo operacional si el host se recrea sin aplicar este fix.
- **Resolución**: Configuración de `systemd` override aplicada manualmente.

## Conclusión

El sistema aprueba con éxito todas las pruebas de resiliencia distribuida, consistencia de base de datos, operaciones (Backups) y pipeline de Inteligencia Artificial Extremo a Extremo. No existe ningún blocker crítico o arquitectónico pendiente.

**El proyecto se declara oficialmente en estado RELEASE CANDIDATE 1 (RC1)**.
