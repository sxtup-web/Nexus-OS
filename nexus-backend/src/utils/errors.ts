export class AppError extends Error {
  public statusCode: number;
  public isOperational: boolean;

  constructor(message: string, statusCode: number = 500, isOperational: boolean = true) {
    super(message);
    this.statusCode = statusCode;
    this.isOperational = isOperational;
    Object.setPrototypeOf(this, new.target.prototype);
    Error.captureStackTrace(this);
  }
}

export class NotFoundError extends AppError {
  constructor(message: string = 'Recurso no encontrado') {
    super(message, 404);
  }
}

export class ForbiddenError extends AppError {
  constructor(message: string = 'No tienes permiso para acceder a este recurso') {
    super(message, 403);
  }
}

export class BadRequestError extends AppError {
  public details?: any;
  constructor(message: string = 'Solicitud inválida', details?: any) {
    super(message, 400);
    this.details = details;
  }
}
