---
status: Approved
last_updated: 2026-07-30
owner: QA / Architecture Team
related_docs:
  - docs/vision/02-product-principles.md
related_adrs:
---

# Testing Strategy

Este documento especifica la metodología oficial para considerar que un cambio es válido o un incidente está cerrado.

## 1. Regla de Oro: Evidencia sobre Inferencia
Cualquier conclusión técnica que afecte al flujo principal del producto no puede basarse en inferencias ("debería funcionar"). Requiere demostración técnica (Evidencia).

## 2. Flujo de Resolución de Bugs / Nuevas Features
Todo desarrollo importante debe seguir este ciclo normativo:

```mermaid
graph TD
    A[Problema Identificado] --> B[Hipótesis]
    B --> C[Recolección de Evidencia]
    C --> D[Alternativas Consideradas]
    D --> E[Decisión]
    E --> F[Implementación]
    F --> G[Validación E2E]
    G --> H[Documentación Actualizada]
```

## 3. Estrategia de Validación E2E (End-to-End)
- **Regla de Producto:** Una tarea no se cierra porque los tests unitarios pasen. Se cierra cuando el flujo del usuario (desde el *Handshake* en el Editor hasta la reproducción del archivo de audio final en *Curator Studio*) funciona de forma ininterrumpida.
- **Herramienta oficial:** Ejecución manual o automatizada de `run_benchmark.ts` y comprobación en la UI.

## 4. Criterios de Aceptación para Bugs
- El problema no es cerrado por el ingeniero que escribe el código.
- El problema solo puede ser marcado como cerrado en `PRODUCT_VALIDATION.md` tras confirmación visual de que la regresión no existe.

## 5. Límites del Sistema
- No sobre-escribimos tests unitarios para lógicas asíncronas hiper-acopladas a APIs externas frágiles (ej. respuestas de Ollama). Probamos los contratos del sistema mediante E2E.

---

## 6. Herramientas de Validación Oficiales (Capability Validation Scripts)

Cada Capacidad implementada debe contar con un script de validación oficial ubicado en `scripts/`. Estos scripts son la herramienta que cierra formalmente un Hito.

### Requisitos de todo Capability Validation Script
- **Sin dependencias globales.** Usa exclusivamente `docker exec`, `curl` y `python3`.
- **Ejecutable desde la raíz del proyecto.** Si se ejecuta desde otro directorio, debe fallar con un mensaje claro.
- **Pre-flight checks.** Verifica que los servicios Docker necesarios están corriendo antes de empezar.
- **Exit codes explícitos.** `exit 0` si todos los tests pasan. `exit 1` si algún test falla. `exit 2` si los servicios no están disponibles. Permite integración en CI/CD.
- **Resumen estandarizado.** El output final siempre muestra: nombre del test, PASS/FAIL por test, total passed/failed.

### Scripts disponibles

| Script | Capacidad | Hito | Referencia |
|---|---|---|---|
| `scripts/test_intent.sh` | Create Mission | Hito 1: Intent Parsing | `docs/capabilities/create-mission.md` |

### Uso de `scripts/test_intent.sh`

**Cuándo ejecutarlo:**
- Antes de cerrar el Hito 1 de la capacidad "Create Mission".
- Tras cualquier cambio en `brain/brain.py` (endpoint `/parse-intent`) o `nexus-backend/src/api/routes.ts` (endpoint `/api/chat/intent`).
- En cualquier pipeline de CI/CD que valide el contrato de intent parsing.

**Cómo ejecutarlo:**
```bash
# Desde la raíz del proyecto, con docker compose ya corriendo:
bash scripts/test_intent.sh

# Para integración CI/CD (verifica el exit code):
bash scripts/test_intent.sh && echo "CI: PASSED" || echo "CI: FAILED"
```

**Output esperado si todos los tests pasan:**
```
================================================================
  Nexus OS — Intent Parsing Validation
  ...
  PASS  Test 1 - Valid URL
  PASS  Test 2 - Missing URL
  PASS  Test 3 - Empty Input

  Summary
  3 Passed
  0 Failed
================================================================
```

