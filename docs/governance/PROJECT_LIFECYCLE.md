# PROJECT_LIFECYCLE.md — Nexus Studio

> Define las fases inmutables de desarrollo y ciclo de vida de las versiones.
> Precedencia: Por debajo de PROJECT_CONSTITUTION.md.

---

## Fases Principales del Proyecto

### 1. Idea & Arquitectura
- **Objetivo**: Definir viabilidad, stack tecnológico y principios fundacionales.
- **Criterio de Entrada**: Nueva necesidad identificada (ej. creación de Nexus Studio).
- **Criterio de Salida**: `ARCHITECTURE.md` y `PROJECT_CONSTITUTION.md` creados. Stack técnico elegido y justificado en ADRs.
- **Documentación Obligatoria**: ADRs iniciales, `ARCHITECTURE.md`.
- **Riesgos**: Análisis parálisis (sobre-ingeniería sin código).

### 2. MVP (Minimum Viable Product)
- **Objetivo**: Demostrar que el pipeline end-to-end funciona en el camino feliz.
- **Criterio de Entrada**: Arquitectura base aprobada.
- **Criterio de Salida**: Pipeline funciona (Descarga → Brain) para 1 vídeo. Sin edge cases.
- **Entregables**: Código base en el repo.

### 3. Beta
- **Objetivo**: Añadir resiliencia, manejo de errores y preparar para producción.
- **Criterio de Entrada**: MVP completado.
- **Criterio de Salida**: Todos los features core implementados. Ausencia de bugs bloqueantes.
- **Riesgos**: Feature creep (añadir demasiadas cosas antes de estabilizar).

### 4. Release Candidate (RC)
- **Objetivo**: Versión potencialmente entregable a producción. Se prueba en entornos reales.
- **Criterio de Entrada**: Features completos.
- **Criterio de Salida**: Checklist de RC cumplido (cero código muerto activo, infraestructura estable, cero secretos hardcodeados, tests pasando).
- **Documentación Obligatoria**: `RC_VALIDATION.md`.
- **Validaciones Requeridas**: Ejecución E2E exitosa documentada.

### 5. Release Freeze
- **Objetivo**: Auditoría SRE y congelación de features para estabilizar el RC.
- **Criterio de Entrada**: RC declarado.
- **Criterio de Salida**: Resolución de todo riesgo alto (🔴). `RELEASE_NOTES` generadas.
- **Prohibido**: Añadir nuevas funcionalidades salvo que mitiguen un blocker crítico.
- **Entregables**: `RELEASE_NOTES.md`.

### 6. Stable Release (vX.Y.Z)
- **Objetivo**: Código etiquetado y operando en producción de forma confiable.
- **Criterio de Entrada**: Release Freeze superado sin incidencias.
- **Criterio de Salida**: Versión desplegada. Tag en Git.
- **Responsables**: Agente SRE o Tech Lead.

---

## Gestión de Versiones (SemVer)

### Patch (vX.Y.**Z**)
- **Objetivo**: Corregir bugs o fallos de seguridad.
- **Criterio de Entrada**: Bug identificado en Stable Release.
- **Regla Estricta**: No puede añadir nuevas funcionalidades. No puede romper compatibilidad.
- **Documentación**: Actualizar `CHANGELOG.md`.

### Minor Version (vX.**Y**.Z)
- **Objetivo**: Añadir funcionalidades retrocompatibles.
- **Criterio de Entrada**: Roadmap indica nuevos features no destructivos.
- **Regla Estricta**: Debe mantener compatibilidad con la base de datos anterior.

### Major Version (**vX**.Y.Z)
- **Objetivo**: Cambios arquitectónicos profundos o incompatibles.
- **Criterio de Entrada**: Aprobación de ADRs que rompen compatibilidad.
- **Regla Estricta**: Requiere script de migración para usuarios de la versión anterior.

### Hotfix
- **Objetivo**: Parche crítico de emergencia en producción.
- **Criterio de Entrada**: Bug crítico en producción que interrumpe el servicio (Blocker).
- **Criterio de Salida**: Fix aplicado, tests añadidos para evitar regresión.
- **Documentación**: `KNOWN_ISSUES.md` actualizado y resuelto.

---

## Fases de Mantenimiento

### Auditorías Continuas (Self-Governance)
- Ocurren durante la fase de **Release Freeze**.
- Auditan dependencias (código muerto), estado documental, infraestructura y seguridad.

### Refactorización y Deuda Técnica
- Se abordan durante el ciclo normal de desarrollo (Beta/Minor).
- Toda refactorización pesada exige que los tests unitarios/E2E ya existan y pasen en verde *antes* de comenzar.

### Migraciones
- Ocurren cuando un componente base cambia (ej. SQLite a PostgreSQL, o cambio de ORM).
- **Criterio**: Requieren script de rollback automático si fallan. Ninguna migración de esquema se ejecuta sin respaldo previo.

### Deprecaciones
- Cuando una funcionalidad o ruta se marca para eliminación.
- Se clasifica (🟢, 🟡, 🔴) según evidencia técnica en `AI_OPERATIONS_MANUAL.md`.

### End of Life (EOL)
- **Objetivo**: Retirar formalmente una versión o componente del sistema.
- **Criterio**: Notificación en `CHANGELOG.md`. Eliminación física del código con un ADR justificativo.
