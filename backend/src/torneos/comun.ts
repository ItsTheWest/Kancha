import { ArgumentsHost, Catch, ExceptionFilter, HttpStatus } from '@nestjs/common';
import type { Response } from 'express';

/** Roles del club que pueden crear y administrar torneos propios. */
export const ROLES_TORNEOS = ['Administrador', 'Entrenador'];

export class ErrorTorneo extends Error {
  constructor(public readonly codigo: string) {
    super(codigo);
    this.name = 'ErrorTorneo';
  }
}

/** Convierte errores de reglas de negocio de torneos en HTTP 422 con el código como mensaje. */
@Catch(ErrorTorneo)
export class FiltroErrorTorneo implements ExceptionFilter {
  catch(error: ErrorTorneo, host: ArgumentsHost) {
    host
      .switchToHttp()
      .getResponse<Response>()
      .status(HttpStatus.UNPROCESSABLE_ENTITY)
      .json({ statusCode: HttpStatus.UNPROCESSABLE_ENTITY, message: error.codigo });
  }
}

export const esUuid = (valor: string | undefined): valor is string =>
  typeof valor === 'string' &&
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(valor);

export const escaparLike = (texto: string): string => texto.replace(/[\\%_]/g, '\\$&');
