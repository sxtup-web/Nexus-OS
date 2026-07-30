# METHODOLOGY_DECISIONS.md — Nexus Studio

> Registro de decisiones metodológicas, organizativas y documentales.
> Para decisiones técnico-arquitectónicas, ver `docs/adr/`.

---

## MD-001 — Production First como filosofía base
**Fecha**: Durante desarrollo inicial  
**Contexto**: El proyecto comenzó con mounts de código fuente en contenedores de producción, secretos hardcodeados y sin healthchecks.  
**Decisión**: Adoptar "Production First" como principio rector. Todo se diseña y valida como si fuera a producción desde el primer commit.  
**Consecuencia**: Mayor rigor inicial, menor deuda técnica a largo plazo.

---

## MD-002 — Documentación como Sistema Operativo
**Fecha**: Bloque 3 (RC1)  
**Contexto**: El proyecto dependía completamente del historial de conversaciones de IA para mantener contexto. Al interrumpirse la conversación, se perdía el hilo de trabajo.  
**Decisión**: La documentación del repositorio debe ser completamente autosuficiente. Ninguna IA ni desarrollador debe necesitar historial de conversaciones para incorporarse al proyecto.  
**Consecuencia**: Se creó la estructura de `docs/` con 13+ documentos vivos. Se estableció la regla: ningún bloque está terminado hasta que la documentación esté actualizada.

---

## MD-003 — Living Documentation (Documentación Viva)
**Fecha**: Bloque 3 (RC1)  
**Contexto**: Los documentos técnicos tendían a quedar obsoletos rápidamente.  
**Decisión**: Toda la documentación es "viva" — debe reflejarse el estado real del proyecto, no un estado pasado. `PROJECT_STATE.md` es la única fuente de verdad del estado.  
**Consecuencia**: Introducción del concepto de "Documentation Debt" como deuda de primera clase.

---

## MD-004 — Release Freeze como Fase Formal
**Fecha**: Cierre de RC1 (2026-07-29)  
**Contexto**: Existía la tentación de seguir añadiendo features sin validar el estado del sistema.  
**Decisión**: Antes de declarar cualquier RC, se realiza una fase de Release Freeze donde no se añaden features nuevas. Se prioriza: auditoría adversarial, simplificación, documentación y tests.  
**Consecuencia**: Mayor confianza en la estabilidad de cada release. El RC1 fue auditado con evidencia técnica antes de declararse.

---

## MD-005 — Política de Eliminación Basada en Evidencia
**Fecha**: Release Freeze RC1 (2026-07-29)  
**Contexto**: Había presión para hacer "limpiezas agresivas" de código potencialmente sin uso.  
**Decisión**: Solo se elimina código cuando existe evidencia técnica completa de que no se usa y que su eliminación no rompe compatibilidad. Se clasifican candidatos en 🟢/🟡/🔴. Solo se elimina automáticamente 🟢.  
**Consecuencia**: Estabilidad sobre limpieza. Deuda técnica 🟡 documentada en `KNOWN_ISSUES.md` para revisión futura.

---

## MD-006 — ADR para Decisiones Arquitectónicas Formales
**Fecha**: Reestructuración documental (2026-07-29)  
**Contexto**: `DECISIONS.md` era un archivo monolítico que mezclaba decisiones técnicas y metodológicas sin estructura formal.  
**Decisión**: Migrar a ADRs formales en `docs/adr/`. Cada ADR tiene un número, estado, contexto, alternativas y consecuencias. Las decisiones metodológicas van a `METHODOLOGY_DECISIONS.md`.  
**Consecuencia**: Mayor trazabilidad. Las decisiones pasadas son más fáciles de encontrar y entender. Se mantiene `DECISIONS.md` de forma consolidada en los ADRs.

---

## MD-007 — Estructura de Gobernanza Documental
**Fecha**: Reestructuración documental (2026-07-29)  
**Contexto**: La documentación no tenía una jerarquía clara ni un punto de entrada unificado.  
**Decisión**: Crear `docs/governance/` para metodología y procesos. Crear `PROJECT_INDEX.md` como puerta de entrada. Definir formalmente el "Orden de Precedencia Documental" (ver `PROJECT_INDEX.md`).  
**Consecuencia**: El repositorio es ahora completamente autosuficiente. Cualquier IA nueva puede incorporarse leyendo únicamente la documentación del repo.
