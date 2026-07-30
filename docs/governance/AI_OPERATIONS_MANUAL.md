# AI_OPERATIONS_MANUAL.md — Nexus Studio

> Manual operativo oficial. Describe cómo trabajar sobre el proyecto.
> No describe el estado actual (ver `PROJECT_STATE.md`).
> Versión: 1.0 | Última revisión: 2026-07-29

---

## 1. Ciclo de Trabajo Estándar

Todo bloque de trabajo sigue este ciclo sin excepción:

```
1. LEER    → Boot Sequence completa (AI_BOOT_SEQUENCE.md)
2. AUDITAR → Entender el problema real, no el síntoma
3. DISEÑAR → Proponer la solución antes de implementar
4. IMPLEMENTAR → Hacer cambios mínimos y precisos
5. VERIFICAR → Demostrar con evidencia que funciona
6. DOCUMENTAR → Actualizar toda la documentación afectada
7. CERRAR → Marcar el bloque como completado
```

**Regla de oro**: Un bloque no está terminado hasta que la documentación esté actualizada.

---

## 2. Análisis Antes de Actuar

Antes de modificar cualquier flujo crítico (jobs, estados, persistencia, comunicación entre servicios):

1. **Analiza el flujo completo de extremo a extremo** para no corregir síntomas.
2. **Identifica la causa raíz**, no el error superficial.
3. **Evalúa el impacto** en todos los servicios que podrían verse afectados.
4. **Consulta los ADRs existentes** para no re-litigar decisiones ya tomadas.

---

## 3. Reglas de Modificación de Código

### 3.1 Política de Eliminación
Solo elimina código cuando exista evidencia técnica suficiente:

| Clasificación | Criterio | Acción |
|---|---|---|
| 🟢 Riesgo Bajo | Evidencia completa de no uso. Impacto de eliminación cero. | Eliminar automáticamente |
| 🟡 Riesgo Medio | Dudas razonables sobre uso dinámico, pipeline o tests | Documentar en `KNOWN_ISSUES.md`. Conservar. |
| 🔴 Riesgo Alto | Podría afectar producción o compatibilidad | No eliminar. Registrar en ADR si se desea reconsiderar. |

**Antes de eliminar cualquier elemento, verifica**: referencias estáticas, referencias dinámicas, uso en scripts, uso en Docker, uso en configuración, uso en documentación, uso en tests.

### 3.2 Simplicidad Primero
- Ante dos implementaciones equivalentes, elige la más simple.
- No añadas abstracción sin necesidad demostrada.
- En cada RC se realiza activamente una fase de simplificación.

### 3.3 Sin Breaking Changes Silenciosos
- Todo cambio que modifique una API pública, un esquema de BD o un contrato de pipeline requiere entrada en `CHANGELOG.md` y evaluación de impacto.

---

## 4. Reglas de Documentación

### 4.1 Qué actualizar según el tipo de cambio

| Tipo de cambio | Documentos a actualizar |
|---|---|
| Nuevo feature | `PROJECT_STATE.md`, `CHANGELOG.md`, `ROADMAP.md`, `HANDOFF.md` |
| Fix de bug | `PROJECT_STATE.md`, `CHANGELOG.md`, `KNOWN_ISSUES.md` (cerrar issue) |
| Cambio arquitectónico | Todo lo anterior + `docs/adr/` (nuevo ADR) + `docs/ARCHITECTURE.md` |
| Cambio en API | `docs/API_REFERENCE.md` |
| Cambio en BD | `docs/DATABASE.md` |
| Cambio en pipeline | `docs/AI_PIPELINE.md`, `docs/MICROSERVICES.md` |
| Cambio en despliegue | `docs/DEPLOYMENT.md` |
| Nuevo test | `docs/TESTING.md` |
| Cambio metodológico | `docs/governance/METHODOLOGY_DECISIONS.md` |

### 4.2 Documentation Debt
Si no tienes tiempo de actualizar toda la documentación relevante en el mismo bloque:

1. Registra la deuda en `docs/KNOWN_ISSUES.md` como "Documentation Debt: [descripción]".
2. El bloque **no se considera terminado** hasta que esa deuda esté saldada.
3. La Documentation Debt tiene la misma prioridad que la deuda técnica de código.

### 4.3 Evitar Duplicación de Documentación
- Cada pieza de información tiene **un único lugar autoritativo**.
- Si necesitas referenciar información de otro documento, usa un enlace, no copies el contenido.
- Si detectas duplicación, consolida y deja solo el documento de mayor precedencia.

---

## 5. Protocolo ante Blockers Críticos

Cuando detectas un blocker crítico (algo que impide la operación correcta en producción):

1. **Detente inmediatamente**. No continúes con el roadmap.
2. **Documenta la causa raíz** en `docs/KNOWN_ISSUES.md` con clasificación 🔴.
3. **Actualiza `PROJECT_STATE.md`** con el estado "Bloqueado".
4. **Corrige el blocker** antes de cualquier otra tarea.
5. **Valida la corrección** con evidencia técnica (no asumas).
6. **Actualiza la documentación** para cerrar el blocker.
7. **Reinicia el flujo normal** desde el punto de interrupción.

---

## 6. Uso de ADRs (Architecture Decision Records)

Crea un ADR cuando:
- Se toma una decisión arquitectónica que afecte múltiples servicios.
- Se cambia un patrón establecido (ej: cambiar la estrategia de autenticación).
- Se adopta o abandona una tecnología.
- Se modifica un principio de la `PROJECT_CONSTITUTION.md`.
- Se rechaza una solución técnica razonable con motivo específico.

**Formato**: `docs/adr/ADR-NNN.md` (ver plantilla en `docs/adr/ADR-000-template.md`).

No crees un ADR para decisiones de implementación menores o fixes de bugs.

---

## 7. Release Candidate (RC) — Checklist

Antes de declarar un RC, verificar:

**Calidad de código**
- [ ] 0 TODO/FIXME activos en código de producción
- [ ] 0 secretos hardcodeados
- [ ] 0 imports sin uso (verificado con herramientas)
- [ ] Tests pasando al 100%

**Infraestructura**
- [ ] Todos los servicios saludables (`/health` en todos)
- [ ] Healthchecks activos en Postgres y Redis
- [ ] Log rotation configurada
- [ ] Variables de entorno documentadas en `.env.example`

**Pipeline E2E**
- [ ] Al menos 1 ejecución real completada de extremo a extremo
- [ ] Inferencia de Ollama verificada desde contenedor
- [ ] Backup y restore verificados

**Documentación**
- [ ] `PROJECT_STATE.md` actualizado
- [ ] `CHANGELOG.md` actualizado
- [ ] `HANDOFF.md` actualizado para el próximo desarrollador
- [ ] 0 Documentation Debt activa
- [ ] `RC_VALIDATION.md` generado con evidencia técnica
- [ ] `RELEASE_NOTES_RC.md` generado

**Auditoría**
- [ ] Dependencias auditadas (0 sin uso 🟢)
- [ ] Código muerto clasificado y documentado
- [ ] ADRs actualizados para decisiones del ciclo

---

## 8. Release Freeze

Durante un Release Freeze:
- **No se añaden features** nuevas salvo que corrijan un blocker crítico.
- **Se prioriza**: simplificación, limpieza, documentación, tests.
- **Solo se elimina código 🟢** (evidencia técnica completa).
- **Todo candidato 🟡/🔴** se documenta en `KNOWN_ISSUES.md` y se conserva.

---

## 9. Política de Simplificación Continua

En cada Release Candidate, buscar activamente:
- ¿Hay código duplicado que pueda consolidarse?
- ¿Hay dependencias que ya no se usen?
- ¿Hay endpoints sin consumidores?
- ¿Hay componentes sin referencias?
- ¿Puede simplificarse el `docker-compose.yml`?
- ¿Puede reducirse la documentación sin perder información?
- ¿Algún ADR puede cerrarse o fusionarse?

El objetivo no es añadir reglas, es **reducir complejidad**.

---

## 10. Self-Governance (Mejora Continua Documental)

La documentación debe tender hacia la simplicidad. Nunca debe crecer por crecer.

En cada Release Candidate deberá auditarse automáticamente:
- **Documentación duplicada**: Identificar y consolidar.
- **Documentación obsoleta**: Eliminar o actualizar.
- **Contradicciones**: Resolver aplicando el Orden de Precedencia (`PROJECT_INDEX.md`).
- **Deuda documental**: Saldar cualquier registro en `KNOWN_ISSUES.md`.
- **Exceso de documentación**: Simplificar protocolos redundantes. Eliminar documentos sin utilidad real.

Este manual se revisa en cada RC para:
- Eliminar reglas obsoletas o contradictorias.
- Fusionar reglas duplicadas.
- Verificar que refleja la práctica real del proyecto.

Si una regla de este manual contradice la práctica observada durante 2+ ciclos, la regla se actualiza (no la práctica).

---

## 11. Comunicación del Agente

Al iniciar un bloque de trabajo, el agente debe declarar:
- **Qué va a hacer** y por qué (referenciando `HANDOFF.md` o `ROADMAP.md`).
- **Qué documentos actualizará** al terminar.

Al finalizar un bloque, el agente debe:
- **Resumir qué hizo** con evidencia (comandos ejecutados, outputs).
- **Listar los documentos actualizados**.
- **Declarar el siguiente paso sugerido** con referencia al `ROADMAP.md`.

---

## Historial del Manual

| Versión | Fecha | Cambios |
|---|---|---|
| 1.0 | 2026-07-29 | Versión inicial. Consolidada de `CONTRIBUTING.md`, prácticas de RC1 y directivas del proyecto. |
