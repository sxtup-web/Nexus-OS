# AI_BOOT_SEQUENCE.md — Nexus Studio

> Procedimiento oficial de incorporación para cualquier agente de IA o desarrollador nuevo.
> Seguir este procedimiento en orden. No saltarse pasos.

---

## Propósito

Este documento define exactamente qué leer, en qué orden, qué verificar y cómo empezar a trabajar sobre Nexus Studio sin necesitar historial de conversaciones ni contexto externo.

---

## Secuencia de Arranque (Boot Sequence)

### PASO 1 — Leer el Estado Actual del Proyecto
```
Archivo: PROJECT_STATE.md (raíz del repositorio)
```
Extraer:
- Versión actual y estado (Alpha / Beta / RC / Producción)
- Último bloque implementado
- Blockers activos
- Siguiente objetivo
- Riesgos conocidos

**Criterio de avance**: Sabes exactamente en qué punto está el proyecto.

---

### PASO 2 — Leer el Mapa del Repositorio
```
Archivo: PROJECT_INDEX.md (raíz del repositorio)
```
Extraer:
- Estructura de carpetas y responsabilidades
- Pipeline completo de extremo a extremo
- Dependencias entre módulos
- Orden de precedencia documental
- Tabla de referencia rápida (qué leer para cada necesidad)

**Criterio de avance**: Entiendes la arquitectura general del sistema.

---

### PASO 3 — Leer los Principios No Negociables
```
Archivo: docs/governance/PROJECT_CONSTITUTION.md
```
Extraer:
- Los 10 principios permanentes
- Cómo se modifican (requieren ADR formal)

**Criterio de avance**: Comprendes qué NO puedes hacer sin justificación formal.

---

### PASO 4 — Leer el Manual Operativo
```
Archivo: docs/governance/AI_OPERATIONS_MANUAL.md
```
Extraer:
- Ciclo de trabajo estándar
- Reglas de documentación
- Política de eliminación de código
- Protocolo ante blockers
- Cuándo y cómo usar ADRs
- Cómo mantener la documentación viva

**Criterio de avance**: Sabes exactamente cómo trabajar sobre este proyecto.

---

### PASO 5 — Leer el Handoff Activo
```
Archivo: docs/HANDOFF.md
```
Extraer:
- Estado de transición actual
- Tareas inmediatas (con prioridad)
- Contexto relevante para el próximo bloque
- Directivas especiales activas

**Criterio de avance**: Sabes exactamente qué hacer a continuación.

---

### PASO 6 — Leer los Problemas Conocidos y el Roadmap
```
Archivos: docs/KNOWN_ISSUES.md + docs/ROADMAP.md
```
Extraer:
- Issues activos y su clasificación de riesgo (🟢🟡🔴)
- Qué está planificado para el próximo ciclo
- Qué deuda técnica / documental existe

**Criterio de avance**: Sabes qué problemas existen y cuáles son las prioridades.

---

### PASO 7 — Lectura Bajo Demanda (Solo si es necesario)

Lee estos documentos únicamente cuando la tarea lo requiera:

| Si necesitas... | Lee... |
|---|---|
| Entender por qué se tomó una decisión | `docs/adr/` (comenzar por ADR-001) |
| Trabajar con la API | `docs/API_REFERENCE.md` |
| Trabajar con la base de datos | `docs/DATABASE.md` |
| Trabajar con el pipeline de IA | `docs/AI_PIPELINE.md` |
| Desplegar o configurar entorno | `docs/DEPLOYMENT.md` |
| Ejecutar o añadir tests | `docs/TESTING.md` |
| Entender los microservicios | `docs/MICROSERVICES.md` |
| Terminología del proyecto | `docs/governance/PROJECT_GLOSSARY.md` |
| Fases del desarrollo (Alpha, RC, etc.) | `docs/governance/PROJECT_LIFECYCLE.md` |
| Protocolos ante incidentes o contingencias | `docs/governance/PROJECT_PLAYBOOK.md` |
| Decisiones metodológicas pasadas | `docs/governance/METHODOLOGY_DECISIONS.md` |

---

## Verificaciones Antes de Comenzar a Trabajar

Antes de escribir código o modificar documentación, confirma:

- [ ] ¿Sabes en qué versión está el proyecto? (`PROJECT_STATE.md`)
- [ ] ¿Sabes cuál es el bloque activo y su objetivo?
- [ ] ¿Hay algún blocker crítico que debas resolver primero?
- [ ] ¿Tu tarea contradice algún principio de la Constitución?
- [ ] ¿Existe ya una solución para lo que vas a implementar? (ver ADRs y código existente)
- [ ] ¿Sabes qué documentos deberás actualizar al terminar?

---

## Protocolo de Trabajo

Una vez completada la Boot Sequence:

1. **Anuncia** tu estado: resume en una frase qué vas a hacer y por qué.
2. **Implementa** siguiendo `AI_OPERATIONS_MANUAL.md`.
3. **Verifica**: no asumas que funciona, demuéstralo con evidencia.
4. **Documenta** antes de cerrar el bloque.
5. **Actualiza** `PROJECT_STATE.md`, `HANDOFF.md`, `CHANGELOG.md` y documentos afectados.

---

## Señales de Alarma (Para Detenerse Inmediatamente)

Si detectas cualquiera de las siguientes situaciones, detente y consulta el `docs/governance/PROJECT_PLAYBOOK.md` antes de continuar:

- Un blocker crítico no registrado en `KNOWN_ISSUES.md`.
- Una contradicción entre documentos de alta precedencia.
- Un cambio que podría romper la compatibilidad del pipeline.
- Un secreto hardcodeado en el código fuente.
- Una migración de base de datos sin rollback.
- Código que falla silenciosamente sin logging.

---

## Incorporación Completada

Cuando hayas completado los 6 pasos y las verificaciones, estás listo para trabajar sobre Nexus Studio. No necesitas nada más que este repositorio.
