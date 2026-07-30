# ADR-005 — Single-User Mode (Sin RBAC)

**Fecha**: RC1 (2026-07-29, retroactivo)
**Estado**: `Aceptado`
**Autor**: Tech Lead (agente IA)

---

## Contexto

El sistema necesita autenticación para proteger las rutas de la API y el acceso al frontend. Existen muchos enfoques, desde Role-Based Access Control (RBAC) complejo hasta integraciones OAuth (Google, GitHub) o multi-tenant.

---

## Decisión

La plataforma operará en "Single-User Mode" para la versión 1.0. Se crea un único usuario administrador a través del endpoint `/api/auth/setup` (que se bloquea después de su uso inicial). No habrá RBAC, ni roles, ni permisos detallados.

---

## Alternativas Consideradas

| Alternativa | Pros | Contras | Razón de descarte |
|---|---|---|---|
| RBAC (Multi-usuario con roles) | Escalabilidad a equipos | Complejidad de base de datos y UI | Innecesario para el caso de uso actual (creador individual) |
| OAuth2 (Google) | Sin gestión de contraseñas | Dependencia de servicio externo, requiere configuración de cliente | Viola simplicidad y autoalojamiento |
| Sin autenticación | Máxima simplicidad | Riesgo de seguridad si se expone a internet | Inaceptable (Production First) |

---

## Consecuencias

**Positivas**:
- Esquema de base de datos simplificado (tabla `User` muy simple, sin `Roles` ni `Permissions`).
- Autenticación rápida de implementar usando JWT en cookies `httpOnly`.
- Código del backend más limpio (sin middleware de verificación de roles).

**Negativas / Riesgos**:
- Si el usuario pierde su contraseña, debe resetearla manualmente en la base de datos (Postgres).
- La arquitectura no soporta múltiples usuarios independientes (multi-tenant) sin refactorización.

**Documentos actualizados**:
- `docs/ARCHITECTURE.md`
- `docs/DATABASE.md`
- `docs/ROADMAP.md` (RBAC movido a backlog v1.1/v1.2)
- `docs/adr/ADR-005.md` (este documento)
