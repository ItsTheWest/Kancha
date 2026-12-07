import { ForbiddenException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { and, asc, desc, eq } from 'drizzle-orm';
import { DB } from '../database/database.module';
import type { Database } from '../database/database.module';
import { cuentasCobro } from '../database/schema';
import { ClubesService } from '../clubes/clubes.service';
import { AuditoriaService } from './auditoria.service';
import { ROLES_PAGOS, esUuid } from './comun';
import type { ActualizarCuentaCobroDto, CrearCuentaCobroDto } from './dto/dtos';

/** Cuentas de cobro: a dónde pagan los jugadores (pago móvil, transferencia, Zelle, efectivo). */
@Injectable()
export class CobrosService {
  constructor(
    @Inject(DB) private readonly db: Database,
    private readonly clubesService: ClubesService,
    private readonly auditoria: AuditoriaService,
  ) {}

  private async esGestor(clubId: string, usuarioId: string): Promise<boolean> {
    try {
      await this.clubesService.asegurarGestionClub(clubId, usuarioId, ROLES_PAGOS);
      return true;
    } catch (error) {
      if (error instanceof ForbiddenException) return false;
      throw error;
    }
  }

  /** Los jugadores solo ven las cuentas activas; el tesorero ve todas. */
  async listar(clubId: string, usuarioId: string) {
    await this.clubesService.asegurarMembresiaClub(clubId, usuarioId);
    const gestor = await this.esGestor(clubId, usuarioId);
    return this.db
      .select()
      .from(cuentasCobro)
      .where(and(eq(cuentasCobro.clubId, clubId), gestor ? undefined : eq(cuentasCobro.activa, true)))
      .orderBy(desc(cuentasCobro.activa), asc(cuentasCobro.creadoEn));
  }

  async crear(clubId: string, usuarioId: string, dto: CrearCuentaCobroDto) {
    await this.clubesService.asegurarGestionClub(clubId, usuarioId, ROLES_PAGOS);
    const [cuenta] = await this.db
      .insert(cuentasCobro)
      .values({
        clubId,
        metodo: dto.metodo,
        titular: dto.titular,
        banco: dto.banco ?? null,
        identificador: dto.identificador,
        documentoTitular: dto.documentoTitular ?? null,
        instrucciones: dto.instrucciones ?? null,
        activa: dto.activa ?? true,
      })
      .returning();
    await this.auditoria.registrar({
      clubId,
      usuarioId,
      accion: 'cuenta_creada',
      entidad: 'cuentas_cobro',
      entidadId: cuenta.id,
      detalle: { metodo: dto.metodo },
    });
    return cuenta;
  }

  async actualizar(clubId: string, cuentaId: string, usuarioId: string, dto: ActualizarCuentaCobroDto) {
    await this.clubesService.asegurarGestionClub(clubId, usuarioId, ROLES_PAGOS);
    if (!esUuid(cuentaId)) throw new NotFoundException('cuenta_no_encontrada');

    const cambios: Partial<typeof cuentasCobro.$inferInsert> = {};
    if (dto.metodo !== undefined) cambios.metodo = dto.metodo;
    if (dto.titular !== undefined) cambios.titular = dto.titular;
    if (dto.banco !== undefined) cambios.banco = dto.banco;
    if (dto.identificador !== undefined) cambios.identificador = dto.identificador;
    if (dto.documentoTitular !== undefined) cambios.documentoTitular = dto.documentoTitular;
    if (dto.instrucciones !== undefined) cambios.instrucciones = dto.instrucciones;
    if (dto.activa !== undefined) cambios.activa = dto.activa;

    if (Object.keys(cambios).length === 0) {
      const [actual] = await this.db
        .select()
        .from(cuentasCobro)
        .where(and(eq(cuentasCobro.id, cuentaId), eq(cuentasCobro.clubId, clubId)))
        .limit(1);
      if (!actual) throw new NotFoundException('cuenta_no_encontrada');
      return actual;
    }

    const [cuenta] = await this.db
      .update(cuentasCobro)
      .set(cambios)
      .where(and(eq(cuentasCobro.id, cuentaId), eq(cuentasCobro.clubId, clubId)))
      .returning();
    if (!cuenta) throw new NotFoundException('cuenta_no_encontrada');
    await this.auditoria.registrar({
      clubId,
      usuarioId,
      accion: 'cuenta_actualizada',
      entidad: 'cuentas_cobro',
      entidadId: cuentaId,
      detalle: { campos: Object.keys(cambios) },
    });
    return cuenta;
  }

  async eliminar(clubId: string, cuentaId: string, usuarioId: string) {
    await this.clubesService.asegurarGestionClub(clubId, usuarioId, ROLES_PAGOS);
    if (!esUuid(cuentaId)) throw new NotFoundException('cuenta_no_encontrada');
    const borradas = await this.db
      .delete(cuentasCobro)
      .where(and(eq(cuentasCobro.id, cuentaId), eq(cuentasCobro.clubId, clubId)))
      .returning({ id: cuentasCobro.id });
    if (borradas.length === 0) throw new NotFoundException('cuenta_no_encontrada');
    await this.auditoria.registrar({
      clubId,
      usuarioId,
      accion: 'cuenta_eliminada',
      entidad: 'cuentas_cobro',
      entidadId: cuentaId,
    });
    return { ok: true };
  }
}
