# ADR-006 — Modelo de Persistencia Definitivo: Separación Mission/Execution (RC-3)

**Fecha**: 2026-07-30
**Estado**: `Aceptado`
**Autor**: Tech Lead (agente IA)

---

## Contexto

Durante la estabilización para RC-3 (Hito 5), se detectó que el agregado `Execution` había acumulado múltiples responsabilidades: representar la intención de negocio (Mission) y representar el estado operativo (Execution). 

Esta ambigüedad impedía una gestión limpia de retries, obligando a duplicar metadatos (como `missionBrief`) o a mutar in situ el registro, corrompiendo la trazabilidad histórica de los intentos y rompiendo el encapsulamiento de Dominio.

---

## Decisiones Arquitectónicas

Se decide consolidar la arquitectura del Dominio separando físicamente y lógicamente la Intención (Mission) de la Operación (Execution).

### 1. Mission como Aggregate Root Ligero

- `Mission` es el único Aggregate Root del sistema.
- **Ligero por diseño**: `Mission` NO hidrata ni contiene un array en memoria de todas las `Execution` pasadas (`executions[]`). Solamente almacena una referencia lógica (`activeExecutionId`) que apunta a la ejecución en curso.
- **Razón**: Evitar un acoplamiento excesivo y penalizaciones de rendimiento al cargar el agregado. El tamaño del Aggregate se limita estrictamente a las propiedades necesarias para tomar decisiones de negocio (Brief, Plan, Status, Active Execution).
- **Razón adicional**: En un sistema de larga duración, una Mission puede acumular decenas de Executions (por reintentos, timeouts, fallos transitorios). Cargar toda esa colección para decidir "¿puedo reintentar?" sería innecesario y costoso. La consulta de historial es una operación de lectura independiente, no una responsabilidad del agregado.

### 2. Execution como Registro Operacional (NO es Aggregate Root)

- `Execution` NO es un Aggregate Root. Es un registro operacional subordinado a `Mission`.
- No se accede a `Execution` como entidad raíz en ninguna operación de negocio.
- Su ciclo de vida está gobernado exclusivamente por `MissionService`.
- Los datos de `Execution` (checkpoints, logs, métricas) son responsabilidad de la infraestructura (Worker, Repository) pero las **transiciones de estado** son responsabilidad exclusiva de `MissionService`.

### 3. Application Service como Orquestador Único

- `MissionService` (capa de Aplicación) es el dueño exclusivo de toda la orquestación.
- **Es un Application Service**, no un Domain Service. Su responsabilidad se limita a:
  - Crear una Mission
  - Crear la primera Execution
  - Solicitar persistencia al Repository
  - Encolar trabajo en BullMQ
  - Coordinar retries
  - Sincronizar estados entre Mission y Execution
- **No contiene reglas de negocio** que puedan vivir dentro de `Mission` (entidad de dominio).

#### 3.1. Prohibición en Repositories

El `PrismaMissionRepository` queda estrictamente relegado a persistir datos. Tiene prohibido:
- Decidir si debe crear una ejecución automáticamente.
- Auto-incrementar el número de intentos (`attempt`).
- Modificar `activeExecutionId`.
- Ejecutar cualquier lógica condicional de negocio.

#### 3.2. Regla de Propiedad Exclusiva: `activeExecutionId`

> **Regla estricta**: Únicamente `MissionService` está autorizado a modificar `Mission.activeExecutionId` en todo el sistema.

- Ningún `Repository` puede reasignarlo.
- Ningún `Worker` puede reasignarlo.
- Ningún endpoint de la API puede reasignarlo directamente.
- Ninguna otra clase o servicio puede reasignarlo.

El `PrismaMissionRepository.save()` persiste el valor que `MissionService` le entregue, pero nunca lo calcula ni lo decide.

### 4. Máquinas de Estados Separadas y Sincronizadas

Existen dos ciclos de vida completamente independientes, coordinados por `MissionService`:

#### Máquina de Estado: Mission (Intención)
- `QUEUED`, `RUNNING`, `COMPLETED`, `FAILED`, `CANCELLED`

#### Máquina de Estado: Execution (Operacional)
- `PENDING`, `RUNNING`, `COMPLETED`, `FAILED`, `RETRYING`

#### Tabla de Transiciones (Orquestadas exclusivamente por `MissionService`):

| Evento (Trigger) | Estado `Mission` resultante | Estado `Execution` (Activa) resultante |
| :--- | :--- | :--- |
| Creación inicial de Misión | `QUEUED` | `PENDING` (Intento 1) |
| Worker inicia procesamiento | `RUNNING` | `RUNNING` |
| Worker termina con éxito | `COMPLETED` | `COMPLETED` |
| Worker falla (Error, Timeout) | `FAILED` | `FAILED` |
| Usuario solicita Retry (`POST`) | `QUEUED` | `PENDING` (Intento N+1) (Nueva Execution) |

*Nota: Al solicitar un Retry, la vieja Execution permanece inmutable en `FAILED` para trazabilidad. La nueva Execution se crea con `attempt = N+1`.*

### 5. Deprecación del Endpoint `/executions`

- Se adopta `POST /missions` como endpoint canónico para crear nuevas misiones.
- Se adopta `POST /missions/:id/retry` como endpoint canónico para reintentos.
- Se adopta `GET /missions` y `GET /missions/:id` como endpoints canónicos de consulta.
- El endpoint `POST /executions` queda **oficialmente deprecado**.
  - Se mantendrá temporalmente por retrocompatibilidad, mapeando internamente a `MissionService.createMission()`.
  - **En futuras versiones (v2.x) será eliminado.**
- **Razón**: El concepto de "crear una Execution" como acción de usuario no tiene sentido en el modelo actual. El usuario crea Misiones. Las Executions son artefactos operacionales internos que gestiona el sistema.

### 6. Integridad Referencial (Cascadas SQL)

El esquema de persistencia garantiza las siguientes cascadas:

```
Project (raíz)
  └── Mission (onDelete: Cascade)
       └── Execution (onDelete: Cascade)
            ├── Clip (onDelete: Cascade)
            └── WorkflowEvent (onDelete: Cascade)
```

- Eliminar un `Project` elimina todas sus `Mission` y su descendencia.
- Eliminar una `Mission` elimina todas sus `Execution`, `Clip` y `WorkflowEvent`.
- Eliminar una `Execution` elimina todos sus `Clip` y `WorkflowEvent`.

---

## Consecuencias

**Positivas**:
- El repositorio recupera su rol pasivo de persistencia de infraestructura.
- La máquina de estados no permite ambigüedades: sabemos si una misión falló o si una ejecución específica falló.
- El histórico de fallos (retries) y los logs de Worker asociados a cada intento se conservan intactos.
- La propiedad exclusiva de `activeExecutionId` por parte de `MissionService` elimina la posibilidad de estados huérfanos o inconsistentes.
- La deprecación de `/executions` simplifica la superficie de la API y alinea la interfaz pública con el modelo de dominio.

**Riesgos / Compromisos**:
- `MissionService` acumula una responsabilidad significativa en la coordinación. Esto se acepta como trade-off consciente dado que es un Application Service cuya función explícita es orquestar.
- Si en el futuro `MissionService` crece excesivamente, se podrá descomponer en Use Cases específicos (e.g., `CreateMissionUseCase`, `RetryMissionUseCase`) manteniendo la misma frontera arquitectónica.
