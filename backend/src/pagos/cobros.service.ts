import { ForbiddenException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { and, asc, desc, eq } from 'drizzle-orm';
import { DB } from '../database/database.module';
import type { Database } from '../database/database.module';
import { cuentasCobro } from '../database/schema';
import { ClubesService } from '../clubes/clubes.service';
import { AuditoriaService } from './auditoria.service';
import { ROLES_PAGOS, esUuid } from './comun';
import { ErrorDominio } from './dominio/dinero';
import type { ActualizarCuentaCobroDto, CrearCuentaCobroDto } from './dto/dtos';

const REGEX_TELEFONO_PAGO_MOVIL = /^0(412|414|416|422|424|426|212)\d{7}$/;
const REGEX_CUENTA_BANCARIA = /^\d{20}$/;
const REGEX_CORREO = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const REGEX_DOCUMENTO_TITULAR = /^[VEJGPC]-?\d{6,10}(-\d)?$/i;
const REGEX_TITULAR = /^[a-zA-ZáéíóúÁÉÍÓÚñÑüÜ0-9\s.'&-]{2,120}$/;

/** Cuentas de cobro: a dónde pagan los jugadores (pago móvil, transferencia, Zelle, efectivo). */
@Injectable()
export class CobrosService {
  constructor(
    @Inject(DB) private readonly db: Database,
    private readonly clubesService: ClubesService,
    private readonly auditoria: AuditoriaService,
  ) {}

  private validarDatosCuenta(datos: {
    metodo: string;
    titular: string;
    banco?: string | null;
    identificador: string;
    documentoTitular?: string | null;
  }): void {
    const titular = datos.titular.trim();
    if (!REGEX_TITULAR.test(titular) || !/[a-zA-ZáéíóúÁÉÍÓÚñÑüÜ]/.test(titular)) {
      throw new ErrorDominio('titular_invalido');
    }

    const identificador = datos.identificador.trim();
    if (datos.metodo === 'pago_movil') {
      if (!datos.banco?.trim()) throw new ErrorDominio('banco_requerido');
      if (!REGEX_TELEFONO_PAGO_MOVIL.test(identificador)) throw new ErrorDominio('telefono_invalido');
    } else if (datos.metodo === 'transferencia') {
      if (!datos.banco?.trim()) throw new ErrorDominio('banco_requerido');
      if (!REGEX_CUENTA_BANCARIA.test(identificador)) throw new ErrorDominio('cuenta_bancaria_invalida');
    } else if (datos.metodo === 'zelle') {
      if (!REGEX_CORREO.test(identificador)) throw new ErrorDominio('correo_zelle_invalido');
    }

    if (datos.documentoTitular && !REGEX_DOCUMENTO_TITULAR.test(datos.documentoTitular.trim())) {
      throw new ErrorDominio('documento_titular_invalido');
    }
  }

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
    this.validarDatosCuenta({
      metodo: dto.metodo,
      titular: dto.titular,
      banco: dto.banco ?? null,
      identificador: dto.identificador,
      documentoTitular: dto.documentoTitular ?? null,
    });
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

    const [actual] = await this.db
      .select()
      .from(cuentasCobro)
      .where(and(eq(cuentasCobro.id, cuentaId), eq(cuentasCobro.clubId, clubId)))
      .limit(1);
    if (!actual) throw new NotFoundException('cuenta_no_encontrada');

    const cambios: Partial<typeof cuentasCobro.$inferInsert> = {};
    if (dto.metodo !== undefined) cambios.metodo = dto.metodo;
    if (dto.titular !== undefined) cambios.titular = dto.titular;
    if (dto.banco !== undefined) cambios.banco = dto.banco;
    if (dto.identificador !== undefined) cambios.identificador = dto.identificador;
    if (dto.documentoTitular !== undefined) cambios.documentoTitular = dto.documentoTitular;
    if (dto.instrucciones !== undefined) cambios.instrucciones = dto.instrucciones;
    if (dto.activa !== undefined) cambios.activa = dto.activa;

    if (Object.keys(cambios).length === 0) return actual;

    this.validarDatosCuenta({
      metodo: dto.metodo ?? actual.metodo,
      titular: dto.titular ?? actual.titular,
      banco: dto.banco !== undefined ? dto.banco : actual.banco,
      identificador: dto.identificador ?? actual.identificador,
      documentoTitular: dto.documentoTitular !== undefined ? dto.documentoTitular : actual.documentoTitular,
    });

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
