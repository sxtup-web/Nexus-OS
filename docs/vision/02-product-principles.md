# Product Principles

> *Status: Active*
> *Last Updated: 2026-07-30*

Estas son las leyes inquebrantables del diseño y desarrollo de Nexus OS. Cualquier nueva funcionalidad, componente o arquitectura debe ser evaluada frente a estos principios.

## 1. Evidencia sobre Inferencia
**Nunca se cierra una tarea basándose en hipótesis.**
Las conclusiones técnicas deben acompañarse de evidencia reproducible (ej. outputs de consola, logs del navegador, métricas HTTP). Un incidente solo se cierra tras una validación E2E en el entorno real de producción.

## 2. Metodología Estratégica del Desarrollo
El orden de prioridad en cualquier iteración es estricto y secuencial:
1. **Arquitectura:** ¿Cómo se estructura y escala este problema?
2. **Funcionalidad:** Implementar la lógica pura.
3. **Validación E2E:** Asegurar que funciona en conjunto.
4. **Documentación:** Registrar la decisión y actualizar el SSOT.
5. **UX:** Refinar la experiencia de usuario.
6. **Diseño Visual:** Pulir colores, tipografías y sombras.

## 3. Transparencia y Trazabilidad (No Black Boxes)
La IA no debe ser una caja negra. El usuario siempre debe saber *qué* está haciendo el sistema, *por qué* lo está haciendo, y *qué agente* es responsable en cada momento. Esto se materializa a través de `workflowId` omnipresentes y el diseño explícito de **Mission Control**.

## 4. Single Responsibility Principle (Incluso en Documentación)
- El código debe estar fuertemente desacoplado.
- La documentación debe ser estrictamente modular. Nunca se duplica información; se enlaza mediante referencias cruzadas. El documento es el **Single Source of Truth (SSOT)**.

## 5. Decisiones por ADR (Architecture Decision Records)
Toda decisión técnica de alto impacto (cambio de protocolo, elección de base de datos, nuevo patrón arquitectónico) no vivirá en el código ni en discusiones efímeras. Debe ser documentada en un ADR en `docs/decisions/` siguiendo el flujo:
`Problema -> Hipótesis -> Evidencia -> Alternativas -> Decisión -> Implementación`
