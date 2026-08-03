# Authorization Matrix

Este documento define las políticas de control de acceso (RBAC / Ownership) para todos los recursos del sistema Nexus. Actualmente el sistema opera bajo un modelo estricto de propiedad (Ownership), donde un usuario es dueño de su Workspace y de todos los recursos anidados bajo el mismo.

## Matriz de Permisos

| Resource | Action | Owner | Admin | Anonymous |
| :--- | :--- | :--- | :--- | :--- |
| Workspace | READ | YES | YES | NO |
| Workspace | CREATE | YES | YES | NO |
| Workspace | UPDATE | YES | YES | NO |
| Workspace | DELETE | YES | YES | NO |
| Project | READ | YES | YES | NO |
| Project | CREATE | YES | YES | NO |
| Project | UPDATE | YES | YES | NO |
| Project | DELETE | YES | YES | NO |
| Mission | READ | YES | YES | NO |
| Mission | CREATE | YES | YES | NO |
| Mission | UPDATE | YES | YES | NO |
| Mission | DELETE | YES | YES | NO |
| Conversation | READ | YES | YES | NO |
| Conversation | CREATE | YES | YES | NO |
| Conversation | UPDATE | YES | YES | NO |
| Conversation | DELETE | YES | YES | NO |
| Message | READ | YES | YES | NO |
| Message | CREATE | YES | YES | NO |
| Clip | READ | YES | YES | NO |
| Clip | UPDATE (Approve/Reject) | YES | YES | NO |

> **Nota:** `Admin` está marcado como `YES` previendo una futura implementación del rol `ADMIN`. Actualmente la autorización se evalúa estrictamente por relación de pertenencia (`userId` en Workspace).
