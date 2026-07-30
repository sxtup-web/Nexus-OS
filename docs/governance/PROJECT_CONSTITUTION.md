# PROJECT_CONSTITUTION.md — Nexus Studio

> Principios permanentes del proyecto. Solo modificables mediante ADR formal.
> Última revisión: 2026-07-29 (v1.0.0-rc.1 Release Freeze)

---

## Propósito

Este documento define los principios no negociables que rigen el desarrollo, la operación y la evolución de Nexus Studio. Cualquier decisión técnica, documental o metodológica que contradiga estos principios requiere un ADR formal que justifique la excepción.

---

## Principios Permanentes

### 1. Production First
Todo código se escribe asumiendo que irá a producción. Antes de hacer un cambio, responde:
- ¿Sobrevive a un reinicio del sistema?
- ¿Hay pérdida de datos si falla?
- ¿Los errores quedan silenciados?
- ¿Genera recursos huérfanos?

### 2. Una Única Fuente de Verdad
Cada pieza de información tiene exactamente un lugar autoritativo. No se duplica información crítica entre documentos. Si existe contradicción, prevalece el documento de mayor precedencia definido en `PROJECT_INDEX.md`.

### 3. Documentación como Sistema Operativo
El repositorio debe ser completamente autosuficiente. Cualquier IA o desarrollador debe poder incorporarse al proyecto leyendo únicamente la documentación del repo, sin historial de conversaciones, sin prompts adicionales, sin contexto externo.

### 4. Sin Regresiones
Ningún cambio rompe funcionalidad existente sin una decisión explícita y documentada. Si un cambio puede romper compatibilidad, se analiza el impacto completo antes de implementarlo.

### 5. Simplicidad sobre Completitud
Ante dos soluciones equivalentes, se elige la más simple. Se prefiere eliminar código sobre añadirlo. Cada Release Candidate incluye una fase de simplificación activa.

### 6. Reutilizar antes de Crear
Antes de implementar algo nuevo, verificar si ya existe un mecanismo equivalente en el proyecto. La deuda técnica por duplicación es tan costosa como la deuda por falta de funcionalidad.

### 7. Cambios Justificados y Verificados
Todo cambio arquitectónico o de comportamiento crítico requiere:
- Análisis de causa raíz (no solo del síntoma).
- Evidencia de que el cambio funciona (no asumir).
- Documentación actualizada antes de considerar el bloque terminado.

### 8. Idempotencia
Las operaciones del pipeline deben poder repetirse sin producir efectos secundarios no deseados. Los jobs interrumpidos se reanudan desde el último checkpoint, no desde cero.

### 9. Secretos Fuera del Código
Ninguna credencial, token, contraseña o clave privada vive en el código fuente, en `docker-compose.yml`, ni en commits de git. Siempre en `.env` (excluido de git).

### 10. Documentación Sincronizada
Ningún bloque de trabajo se considera terminado hasta que la documentación refleje el nuevo estado del proyecto. La Documentation Debt es deuda técnica de primera clase.

### 11. Project Memory (Memoria del Proyecto)
Todo conocimiento permanente descubierto durante el desarrollo (lecciones, decisiones, mejoras) debe sobrevivir al historial del chat. El repositorio es la *única* memoria permanente.

### 12. Future Compatibility
La estructura documental se diseña para permanecer válida independientemente del modelo de IA, proveedor, lenguaje o infraestructura futura. Debe ser útil durante años.

---

## Modificación de estos Principios

Para modificar, añadir o eliminar un principio de esta constitución:

1. Crear un ADR en `docs/adr/` que justifique el cambio.
2. El ADR debe estar aprobado (marcado como `Status: Accepted`) antes de modificar este documento.
3. Actualizar `docs/CHANGELOG.md` con el cambio constitucional.
4. Actualizar `PROJECT_STATE.md` si el cambio afecta el estado operacional.

---

## Historial de Versiones

| Versión | Fecha | Descripción |
|---|---|---|
| 1.0 | 2026-07-29 | Constitución inicial, extraída de `CONTRIBUTING.md` y práctica acumulada de RC1 |
