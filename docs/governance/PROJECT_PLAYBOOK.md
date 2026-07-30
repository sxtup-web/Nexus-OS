# PROJECT_PLAYBOOK.md — Nexus Studio

> Manual de actuación operativa ante contingencias e incidentes.
> Precedencia: Por debajo de PROJECT_CONSTITUTION.md y AI_OPERATIONS_MANUAL.md.

---

## 1. Protocolos de Contexto e Inteligencia Artificial

### 1.1 Nueva Sesión / Pérdida de Contexto / Cambio de IA
- **Cuándo Aplica**: Una IA pierde el contexto, se inicia un nuevo chat, cambia de proveedor (Gemini, Claude, GPT), o se excede el límite de tokens.
- **Pasos a Seguir**:
  1. Ejecutar estrictamente `AI_BOOT_SEQUENCE.md`.
  2. Leer `PROJECT_STATE.md` para conocer el bloque y estado.
  3. Leer `HANDOFF.md` para identificar la última tarea interrumpida.
- **Validaciones**: Verificar si el último job en ejecución se completó correctamente leyendo `task.md` y `PROJECT_STATE.md`.
- **Criterio de Resolución**: La IA es capaz de listar las tareas pendientes y proponer el siguiente paso coherente con `ROADMAP.md` sin rehacer análisis pasados.

### 1.2 Cambio de Modelo LLM Local (Ollama)
- **Cuándo Aplica**: Se cambia el modelo local (ej. de `qwen2.5` a `llama3`).
- **Pasos a Seguir**:
  1. Descargar el modelo en el host: `ollama pull <modelo>`.
  2. Actualizar `.env` con el nuevo `OLLAMA_MODEL`.
  3. Ejecutar los tests de inferencia en el contenedor `brain` para validar compatibilidad de prompt.
- **Documentación a Actualizar**: `PROJECT_INDEX.md` (sección tecnologías) y `docs/AI_PIPELINE.md`.

---

## 2. Protocolos de Incidentes Críticos

### 2.1 Bug Crítico en Producción (Hotfix)
- **Cuándo Aplica**: Un error que corrompe datos o impide la ejecución del pipeline principal.
- **Pasos a Seguir**:
  1. Marcar el estado en `PROJECT_STATE.md` como "Bloqueado".
  2. Registrar en `KNOWN_ISSUES.md` con severidad 🔴.
  3. Crear un script de reproducción mínima (aislar el error).
  4. Aplicar parche.
  5. Añadir test unitario/E2E que verifique que no vuelva a ocurrir.
- **Documentación a Actualizar**: `CHANGELOG.md` (sección Hotfix).
- **Criterio de Resolución**: El test de regresión pasa, y el pipeline E2E se completa exitosamente en entorno real.

### 2.2 Fallo de Corrupción Documental
- **Cuándo Aplica**: Documentos borrados accidentalmente, o dos documentos afirman estados del proyecto contradictorios.
- **Pasos a Seguir**:
  1. Consultar el repositorio Git (si aplica) o aplicar "Orden de Precedencia" de `PROJECT_INDEX.md`.
  2. El documento de mayor precedencia dicta la verdad; el documento de menor precedencia se reescribe.
  3. Si la base del proyecto real difiere de ambos, se audita el código real y se actualiza `PROJECT_STATE.md` para reflejar la realidad, no el deseo.

---

## 3. Protocolos de Infraestructura

### 3.1 Recuperación tras Caída de Base de Datos (PostgreSQL)
- **Cuándo Aplica**: El contenedor de BD cae, o los datos se corrompen.
- **Pasos a Seguir**:
  1. Detener el Backend (`docker stop nexus-backend`).
  2. Ejecutar `scripts/restore.sh` para volcar el último backup SQL.
  3. Reiniciar Backend. BullMQ reintentará los jobs en estado `RUNNING` desde la última etapa validada (Checkpointing).
- **Validaciones**: Ejecutar healthcheck de Prisma. Verificar tabla `Execution`.

### 3.2 Fallo de Compilación / Docker Build
- **Cuándo Aplica**: Un cambio de dependencias (NPM o Python) rompe la imagen de Docker.
- **Pasos a Seguir**:
  1. Revertir `package.json` o `requirements.txt` al estado funcional anterior.
  2. Aislar el paquete problemático.
  3. No usar `latest` en imágenes base en producción; fijar la versión en el `Dockerfile`.

---

## 4. Protocolos de Gestión de Ciclo de Vida

### 4.1 Deuda Técnica / Documental
- **Cuándo Aplica**: Se identifica código duplicado o documentación desactualizada que no puede arreglarse en el bloque actual.
- **Pasos a Seguir**:
  1. Registrar obligatoriamente en `KNOWN_ISSUES.md`.
  2. Asignar severidad (🟡 Medio).
  3. Incluir en el `HANDOFF.md` para ser abordado en la fase de Release Freeze o próximo Sprint de Mantenimiento.

### 4.2 Migraciones y Refactorizaciones
- **Cuándo Aplica**: Reescritura masiva de un componente, o cambio de esquema de Prisma crítico.
- **Pasos a Seguir**:
  1. Redactar ADR documentando la razón y el plan.
  2. Crear backup completo (`scripts/backup.sh`) antes de ejecutar el comando de migración.
  3. Mantener temporalmente el código antiguo como fallback hasta que la migración se valide en producción (Release Candidate).
- **Documentación a Actualizar**: `docs/DATABASE.md` (si aplica), `CHANGELOG.md`.

---

## 5. Protocolos de Auditoría (Release Freeze)

### 5.1 Auditoría de Dependencias
- **Pasos**: Usar herramientas estáticas (`depcheck`, `pipreqs`) para validar 0 dependencias huérfanas. Clasificar y eliminar código 🟢 de Riesgo Bajo.

### 5.2 Auditoría Documental
- **Pasos**: 
  1. Buscar enlaces rotos.
  2. Validar que `PROJECT_STATE.md` describe la arquitectura *actual*, no la futura.
  3. Condensar: eliminar texto repetitivo de manuales y fusionar reglas en `AI_OPERATIONS_MANUAL.md`.
