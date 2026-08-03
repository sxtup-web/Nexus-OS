import { MissionBrief, ExecutionPlan } from '../../domain/mission/types';

/**
 * Integration Contract: MissionExecutionDto
 * 
 * Este DTO es el ÚNICO contrato oficial que viaja a través del Anti-Corruption Layer (ACL)
 * hacia BullMQ y es consumido por los microservicios en Python.
 * No es un espejo del Aggregate Root (Mission), ya que oculta los metadatos de persistencia
 * (como projectId o fechas) que son irrelevantes para la ejecución física del proceso.
 */
export interface MissionExecutionDto {
  /**
   * Versión del esquema del contrato para evitar divergencias futuras
   */
  schema_version: "1.0";
  
  /**
   * El identificador único de la ejecución de esta Misión. 
   * Usado para trazabilidad y callbacks desde Python.
   */
  execution_id: string;

  /**
   * El qué: Intención estructurada y parámetros de contenido.
   */
  brief: MissionBrief;

  /**
   * El cómo: Parámetros técnicos, agentes y formatos de exportación.
   */
  plan: ExecutionPlan;
}
