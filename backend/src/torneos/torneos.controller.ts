import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post, Query, UseFilters } from '@nestjs/common';
import { UsuarioActual } from '../auth/decoradores/usuario-actual.decorador';
import type { UsuarioAutenticado } from '../auth/tipos';
import { FiltroErrorTorneo } from './comun';
import {
  ActualizarEquipoTorneoDto,
  ActualizarTorneoDto,
  AgregarEquipoTorneoDto,
  CrearTorneoDto,
  RegistrarResultadoDto,
} from './dto/dtos';
import { TorneosService } from './torneos.service';

@Controller('clubes/:clubId/torneos')
@UseFilters(FiltroErrorTorneo)
export class TorneosController {
  constructor(private readonly torneos: TorneosService) {}

  @Get()
  listar(@Param('clubId') clubId: string, @UsuarioActual() u: UsuarioAutenticado) {
    return this.torneos.listar(clubId, u.id);
  }

  @Get('equipos-sistema')
  buscarEquiposSistema(
    @Param('clubId') clubId: string,
    @UsuarioActual() u: UsuarioAutenticado,
    @Query('q') q?: string,
    @Query('deporte') deporte?: string,
  ) {
    return this.torneos.buscarEquiposSistema(clubId, u.id, q, deporte);
  }

  @Post()
  @HttpCode(201)
  crear(@Param('clubId') clubId: string, @UsuarioActual() u: UsuarioAutenticado, @Body() dto: CrearTorneoDto) {
    return this.torneos.crear(clubId, u.id, dto);
  }

  @Get(':torneoId')
  obtener(
    @Param('clubId') clubId: string,
    @Param('torneoId') torneoId: string,
    @UsuarioActual() u: UsuarioAutenticado,
  ) {
    return this.torneos.obtener(clubId, torneoId, u.id);
  }

  @Patch(':torneoId')
  actualizar(
    @Param('clubId') clubId: string,
    @Param('torneoId') torneoId: string,
    @UsuarioActual() u: UsuarioAutenticado,
    @Body() dto: ActualizarTorneoDto,
  ) {
    return this.torneos.actualizar(clubId, torneoId, u.id, dto);
  }

  @Delete(':torneoId')
  eliminar(
    @Param('clubId') clubId: string,
    @Param('torneoId') torneoId: string,
    @UsuarioActual() u: UsuarioAutenticado,
  ) {
    return this.torneos.eliminar(clubId, torneoId, u.id);
  }

  @Post(':torneoId/equipos')
  @HttpCode(201)
  agregarEquipo(
    @Param('clubId') clubId: string,
    @Param('torneoId') torneoId: string,
    @UsuarioActual() u: UsuarioAutenticado,
    @Body() dto: AgregarEquipoTorneoDto,
  ) {
    return this.torneos.agregarEquipo(clubId, torneoId, u.id, dto);
  }

  @Patch(':torneoId/equipos/:equipoId')
  actualizarEquipo(
    @Param('clubId') clubId: string,
    @Param('torneoId') torneoId: string,
    @Param('equipoId') equipoId: string,
    @UsuarioActual() u: UsuarioAutenticado,
    @Body() dto: ActualizarEquipoTorneoDto,
  ) {
    return this.torneos.actualizarEquipo(clubId, torneoId, equipoId, u.id, dto);
  }

  @Delete(':torneoId/equipos/:equipoId')
  retirarEquipo(
    @Param('clubId') clubId: string,
    @Param('torneoId') torneoId: string,
    @Param('equipoId') equipoId: string,
    @UsuarioActual() u: UsuarioAutenticado,
  ) {
    return this.torneos.retirarEquipo(clubId, torneoId, equipoId, u.id);
  }

  @Post(':torneoId/iniciar')
  @HttpCode(200)
  iniciar(
    @Param('clubId') clubId: string,
    @Param('torneoId') torneoId: string,
    @UsuarioActual() u: UsuarioAutenticado,
  ) {
    return this.torneos.iniciar(clubId, torneoId, u.id);
  }

  @Post(':torneoId/cerrar-grupos')
  @HttpCode(200)
  cerrarGrupos(
    @Param('clubId') clubId: string,
    @Param('torneoId') torneoId: string,
    @UsuarioActual() u: UsuarioAutenticado,
  ) {
    return this.torneos.cerrarGruposYPoblarLlaves(clubId, torneoId, u.id);
  }

  @Patch(':torneoId/partidos/:partidoId')
  registrarResultado(
    @Param('clubId') clubId: string,
    @Param('torneoId') torneoId: string,
    @Param('partidoId') partidoId: string,
    @UsuarioActual() u: UsuarioAutenticado,
    @Body() dto: RegistrarResultadoDto,
  ) {
    return this.torneos.registrarResultado(clubId, torneoId, partidoId, u.id, dto);
  }
}
