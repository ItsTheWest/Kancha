import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post, Put, Query, UseFilters } from '@nestjs/common';
import { UsuarioActual } from '../auth/decoradores/usuario-actual.decorador';
import type { UsuarioAutenticado } from '../auth/tipos';
import { CargosService } from './cargos.service';
import { CobrosService } from './cobros.service';
import { FiltroErrorDominio } from './comun';
import { ConceptosService } from './conceptos.service';
import {
  ActualizarCargoDto,
  ActualizarConceptoDto,
  ActualizarConfiguracionDto,
  ActualizarCuentaCobroDto,
  ActualizarGastoDto,
  AnularCargoDto,
  AprobarPagoDto,
  CrearConceptoDto,
  CrearCuentaCobroDto,
  CrearGastoDto,
  CrearPagoDto,
  DefinirDestinatariosDto,
  GenerarCargosDto,
  RechazarPagoDto,
  TasaPersonalizadaDto,
} from './dto/dtos';
import { EstadisticasService } from './estadisticas.service';
import { GastosService } from './gastos.service';
import { PagosService } from './pagos.service';
import { TasasService } from './tasas.service';

const aNumero = (v: string | undefined) => (v === undefined || v === '' ? undefined : Number(v));

@Controller('clubes/:clubId/pagos')
@UseFilters(FiltroErrorDominio)
export class PagosController {
  constructor(
    private readonly tasas: TasasService,
    private readonly cobros: CobrosService,
    private readonly conceptos: ConceptosService,
    private readonly cargos: CargosService,
    private readonly pagos: PagosService,
    private readonly gastos: GastosService,
    private readonly estadisticas: EstadisticasService,
  ) {}

  // ---- Tasas y configuración -------------------------------------------------
  @Get('configuracion')
  configuracion(@Param('clubId') clubId: string, @UsuarioActual() u: UsuarioAutenticado) {
    return this.tasas.resumenClub(clubId, u.id);
  }

  @Put('configuracion')
  actualizarConfiguracion(
    @Param('clubId') clubId: string,
    @UsuarioActual() u: UsuarioAutenticado,
    @Body() dto: ActualizarConfiguracionDto,
  ) {
    return this.tasas.actualizarConfiguracion(clubId, u.id, dto);
  }

  @Put('tasa-personalizada')
  tasaPersonalizada(
    @Param('clubId') clubId: string,
    @UsuarioActual() u: UsuarioAutenticado,
    @Body() dto: TasaPersonalizadaDto,
  ) {
    return this.tasas.definirTasaPersonalizada(clubId, u.id, dto.tasa, dto.activar ?? false);
  }

  @Get('tasas/historial')
  historialTasas(
    @Param('clubId') clubId: string,
    @Query('moneda') moneda: string | undefined,
    @UsuarioActual() u: UsuarioAutenticado,
  ) {
    return this.tasas.historial(clubId, u.id, moneda === 'EUR' ? 'EUR' : 'USD');
  }

  @Post('tasas/sincronizar')
  @HttpCode(200)
  sincronizarTasas(@Param('clubId') clubId: string, @UsuarioActual() u: UsuarioAutenticado) {
    return this.tasas.sincronizarManual(clubId, u.id);
  }

  // ---- Cuentas de cobro ------------------------------------------------------
  @Get('cuentas')
  cuentas(@Param('clubId') clubId: string, @UsuarioActual() u: UsuarioAutenticado) {
    return this.cobros.listar(clubId, u.id);
  }

  @Post('cuentas')
  @HttpCode(201)
  crearCuenta(@Param('clubId') clubId: string, @UsuarioActual() u: UsuarioAutenticado, @Body() dto: CrearCuentaCobroDto) {
    return this.cobros.crear(clubId, u.id, dto);
  }

  @Patch('cuentas/:cuentaId')
  actualizarCuenta(
    @Param('clubId') clubId: string,
    @Param('cuentaId') cuentaId: string,
    @UsuarioActual() u: UsuarioAutenticado,
    @Body() dto: ActualizarCuentaCobroDto,
  ) {
    return this.cobros.actualizar(clubId, cuentaId, u.id, dto);
  }

  @Delete('cuentas/:cuentaId')
  eliminarCuenta(@Param('clubId') clubId: string, @Param('cuentaId') cuentaId: string, @UsuarioActual() u: UsuarioAutenticado) {
    return this.cobros.eliminar(clubId, cuentaId, u.id);
  }

  // ---- Conceptos -------------------------------------------------------------
  @Get('conceptos')
  listarConceptos(
    @Param('clubId') clubId: string,
    @Query('alcance') alcance: string | undefined,
    @Query('activo') activo: string | undefined,
    @UsuarioActual() u: UsuarioAutenticado,
  ) {
    return this.conceptos.listar(clubId, u.id, {
      alcance,
      activo: activo === undefined ? undefined : activo === 'true',
    });
  }

  @Post('conceptos')
  @HttpCode(201)
  crearConcepto(@Param('clubId') clubId: string, @UsuarioActual() u: UsuarioAutenticado, @Body() dto: CrearConceptoDto) {
    return this.conceptos.crear(clubId, u.id, dto);
  }

  @Post('conceptos/emitir-periodicos')
  @HttpCode(200)
  emitirPeriodicos(@Param('clubId') clubId: string, @UsuarioActual() u: UsuarioAutenticado) {
    return this.conceptos.emitirPeriodicosClub(clubId, u.id);
  }

  @Get('conceptos/:conceptoId')
  obtenerConcepto(@Param('clubId') clubId: string, @Param('conceptoId') id: string, @UsuarioActual() u: UsuarioAutenticado) {
    return this.conceptos.obtener(clubId, id, u.id);
  }

  @Patch('conceptos/:conceptoId')
  actualizarConcepto(
    @Param('clubId') clubId: string,
    @Param('conceptoId') id: string,
    @UsuarioActual() u: UsuarioAutenticado,
    @Body() dto: ActualizarConceptoDto,
  ) {
    return this.conceptos.actualizar(clubId, id, u.id, dto);
  }

  @Delete('conceptos/:conceptoId')
  eliminarConcepto(@Param('clubId') clubId: string, @Param('conceptoId') id: string, @UsuarioActual() u: UsuarioAutenticado) {
    return this.conceptos.eliminar(clubId, id, u.id);
  }

  @Get('conceptos/:conceptoId/destinatarios')
  destinatarios(@Param('clubId') clubId: string, @Param('conceptoId') id: string, @UsuarioActual() u: UsuarioAutenticado) {
    return this.conceptos.listarDestinatarios(clubId, id, u.id);
  }

  @Put('conceptos/:conceptoId/destinatarios')
  definirDestinatarios(
    @Param('clubId') clubId: string,
    @Param('conceptoId') id: string,
    @UsuarioActual() u: UsuarioAutenticado,
    @Body() dto: DefinirDestinatariosDto,
  ) {
    return this.conceptos.definirDestinatarios(clubId, id, u.id, dto);
  }

  @Post('conceptos/:conceptoId/generar')
  @HttpCode(200)
  generarCargos(
    @Param('clubId') clubId: string,
    @Param('conceptoId') id: string,
    @UsuarioActual() u: UsuarioAutenticado,
    @Body() dto: GenerarCargosDto,
  ) {
    return this.conceptos.generarCargos(clubId, id, u.id, dto.miembroIds);
  }

  // ---- Cargos ----------------------------------------------------------------
  @Get('cargos')
  listarCargos(
    @Param('clubId') clubId: string,
    @UsuarioActual() u: UsuarioAutenticado,
    @Query('estado') estado?: string,
    @Query('miembroId') miembroId?: string,
    @Query('conceptoId') conceptoId?: string,
    @Query('categoriaId') categoriaId?: string,
    @Query('q') q?: string,
    @Query('desde') desde?: string,
    @Query('hasta') hasta?: string,
    @Query('pagina') pagina?: string,
    @Query('porPagina') porPagina?: string,
  ) {
    return this.cargos.listar(clubId, u.id, {
      estado,
      miembroId,
      conceptoId,
      categoriaId,
      q,
      desde,
      hasta,
      pagina: aNumero(pagina),
      porPagina: aNumero(porPagina),
    });
  }

  @Get('mis-cargos')
  misCargos(@Param('clubId') clubId: string, @UsuarioActual() u: UsuarioAutenticado) {
    return this.cargos.misCargos(clubId, u.id);
  }

  @Patch('cargos/:cargoId')
  actualizarCargo(
    @Param('clubId') clubId: string,
    @Param('cargoId') id: string,
    @UsuarioActual() u: UsuarioAutenticado,
    @Body() dto: ActualizarCargoDto,
  ) {
    return this.cargos.actualizar(clubId, id, u.id, dto);
  }

  @Post('cargos/:cargoId/anular')
  @HttpCode(200)
  anularCargo(
    @Param('clubId') clubId: string,
    @Param('cargoId') id: string,
    @UsuarioActual() u: UsuarioAutenticado,
    @Body() dto: AnularCargoDto,
  ) {
    return this.cargos.anular(clubId, id, u.id, dto);
  }

  // ---- Pagos -----------------------------------------------------------------
  @Get('mis-pagos')
  misPagos(@Param('clubId') clubId: string, @UsuarioActual() u: UsuarioAutenticado) {
    return this.pagos.misPagos(clubId, u.id);
  }

  @Post('mis-pagos')
  @HttpCode(201)
  reportarPago(@Param('clubId') clubId: string, @UsuarioActual() u: UsuarioAutenticado, @Body() dto: CrearPagoDto) {
    return this.pagos.crear(clubId, u.id, dto, { comoJugador: true });
  }

  @Get('pagos')
  listarPagos(
    @Param('clubId') clubId: string,
    @UsuarioActual() u: UsuarioAutenticado,
    @Query('estado') estado?: string,
    @Query('metodo') metodo?: string,
    @Query('miembroId') miembroId?: string,
    @Query('categoriaId') categoriaId?: string,
    @Query('conceptoId') conceptoId?: string,
    @Query('q') q?: string,
    @Query('desde') desde?: string,
    @Query('hasta') hasta?: string,
    @Query('pagina') pagina?: string,
    @Query('porPagina') porPagina?: string,
  ) {
    return this.pagos.listar(clubId, u.id, {
      estado,
      metodo,
      miembroId,
      categoriaId,
      conceptoId,
      q,
      desde,
      hasta,
      pagina: aNumero(pagina),
      porPagina: aNumero(porPagina),
    });
  }

  @Post('pagos')
  @HttpCode(201)
  registrarPago(@Param('clubId') clubId: string, @UsuarioActual() u: UsuarioAutenticado, @Body() dto: CrearPagoDto) {
    return this.pagos.crear(clubId, u.id, dto);
  }

  @Get('pagos/:pagoId')
  obtenerPago(@Param('clubId') clubId: string, @Param('pagoId') id: string, @UsuarioActual() u: UsuarioAutenticado) {
    return this.pagos.obtener(clubId, id, u.id);
  }

  @Post('pagos/:pagoId/aprobar')
  @HttpCode(200)
  aprobarPago(
    @Param('clubId') clubId: string,
    @Param('pagoId') id: string,
    @UsuarioActual() u: UsuarioAutenticado,
    @Body() dto: AprobarPagoDto,
  ) {
    return this.pagos.aprobar(clubId, id, u.id, dto);
  }

  @Post('pagos/:pagoId/rechazar')
  @HttpCode(200)
  rechazarPago(
    @Param('clubId') clubId: string,
    @Param('pagoId') id: string,
    @UsuarioActual() u: UsuarioAutenticado,
    @Body() dto: RechazarPagoDto,
  ) {
    return this.pagos.rechazar(clubId, id, u.id, dto);
  }

  @Post('pagos/:pagoId/reversar')
  @HttpCode(200)
  reversarPago(
    @Param('clubId') clubId: string,
    @Param('pagoId') id: string,
    @UsuarioActual() u: UsuarioAutenticado,
    @Body() dto: RechazarPagoDto,
  ) {
    return this.pagos.reversar(clubId, id, u.id, dto);
  }

  // ---- Gastos ----------------------------------------------------------------
  @Get('gastos')
  listarGastos(
    @Param('clubId') clubId: string,
    @UsuarioActual() u: UsuarioAutenticado,
    @Query('categoria') categoria?: string,
    @Query('q') q?: string,
    @Query('desde') desde?: string,
    @Query('hasta') hasta?: string,
    @Query('incluirAnulados') incluirAnulados?: string,
    @Query('pagina') pagina?: string,
    @Query('porPagina') porPagina?: string,
  ) {
    return this.gastos.listar(clubId, u.id, {
      categoria,
      q,
      desde,
      hasta,
      incluirAnulados: incluirAnulados === 'true',
      pagina: aNumero(pagina),
      porPagina: aNumero(porPagina),
    });
  }

  @Post('gastos')
  @HttpCode(201)
  crearGasto(@Param('clubId') clubId: string, @UsuarioActual() u: UsuarioAutenticado, @Body() dto: CrearGastoDto) {
    return this.gastos.crear(clubId, u.id, dto);
  }

  @Patch('gastos/:gastoId')
  actualizarGasto(
    @Param('clubId') clubId: string,
    @Param('gastoId') id: string,
    @UsuarioActual() u: UsuarioAutenticado,
    @Body() dto: ActualizarGastoDto,
  ) {
    return this.gastos.actualizar(clubId, id, u.id, dto);
  }

  @Post('gastos/:gastoId/anular')
  @HttpCode(200)
  anularGasto(@Param('clubId') clubId: string, @Param('gastoId') id: string, @UsuarioActual() u: UsuarioAutenticado) {
    return this.gastos.anular(clubId, id, u.id);
  }

  // ---- Estadísticas ----------------------------------------------------------
  @Get('estadisticas')
  resumen(@Param('clubId') clubId: string, @UsuarioActual() u: UsuarioAutenticado, @Query('mes') mes?: string) {
    return this.estadisticas.resumen(clubId, u.id, mes);
  }
}
