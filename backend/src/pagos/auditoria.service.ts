import { Inject, Injectable } from '@nestjs/common';
import { DB } from '../database/database.module';
import type { Database } from '../database/database.module';
import { registrosAuditoria } from '../database/schema';

type Ejecutor = Pick<Database, 'insert'>;

@Injectable()
export class AuditoriaService {
  constructor(@Inject(DB) private readonly db: Database) {}

  /** Deja constancia de una acción sobre dinero. Acepta una transacción para que sea atómica con el cambio. */
  async registrar(
    entrada: {
      clubId: string;
      usuarioId: string | null;
      accion: string;
      entidad: string;
      entidadId?: string | null;
      detalle?: Record<string, unknown>;
    },
    ejecutor: Ejecutor = this.db,
  ) {
    await ejecutor.insert(registrosAuditoria).values({
      clubId: entrada.clubId,
      usuarioId: entrada.usuarioId,
      accion: entrada.accion,
      entidad: entrada.entidad,
      entidadId: entrada.entidadId ?? null,
      detalle: entrada.detalle ?? {},
    });
  }
}
