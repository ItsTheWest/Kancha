import { ArgumentsHost, Catch, ExceptionFilter, HttpStatus } from '@nestjs/common';
import type { Response } from 'express';
import { ErrorDominio } from './dominio/dinero';

/** Roles del club que pueden administrar cobros, pagos y gastos. */
export const ROLES_PAGOS = ['Administrador', 'Tesorero'];

/** Convierte los errores de reglas de negocio en HTTP 422 con el código como mensaje. */
@Catch(ErrorDominio)
export class FiltroErrorDominio implements ExceptionFilter {
  catch(error: ErrorDominio, host: ArgumentsHost) {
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

/** Escapa % y _ para búsquedas con ILIKE. */
export const escaparLike = (texto: string): string => texto.replace(/[\\%_]/g, '\\$&');
