import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { UsuarioActual } from '../auth/decoradores/usuario-actual.decorador';
import type { UsuarioAutenticado } from '../auth/tipos';
import { AlineacionesService } from './alineaciones.service';
import { ArchivosClubService } from './archivos-club.service';
import { ClubesService } from './clubes.service';
import { ActualizarCategoriaDto } from './dto/actualizar-categoria.dto';
import { ActualizarClubDto } from './dto/actualizar-club.dto';
import { ActualizarMiembroDto } from './dto/actualizar-miembro.dto';
import { CrearCategoriaDto } from './dto/crear-categoria.dto';
import { CrearClubDto } from './dto/crear-club.dto';
import { CrearMiembroManualDto } from './dto/crear-miembro-manual.dto';
import { GuardarAlineacionDto } from './dto/guardar-alineacion.dto';
import { SubirArchivoJugadorDto } from './dto/subir-archivo-jugador.dto';
import { SubirFotoJugadorDto } from './dto/subir-foto-jugador.dto';
import { UnirseCodigoDto } from './dto/unirse-codigo.dto';
import { VincularUsuarioClubDto } from './dto/vincular-usuario-club.dto';
import { MiembrosService } from './miembros.service';

@Controller('clubes')
export class ClubesController {
  constructor(
    private readonly clubesService: ClubesService,
    private readonly miembrosService: MiembrosService,
    private readonly alineacionesService: AlineacionesService,
    private readonly archivosClubService: ArchivosClubService,
  ) {}

  @Post()
  @HttpCode(201)
  crear(
    @UsuarioActual() usuario: UsuarioAutenticado,
    @Body() dto: CrearClubDto,
  ) {
    return this.clubesService.crearClub(usuario.id, dto);
  }

  @Get('mis-clubes')
  misClubes(@UsuarioActual() usuario: UsuarioAutenticado) {
    return this.clubesService.misClubes(usuario.id);
  }

  @Post('unirse')
  unirseConCodigo(
    @UsuarioActual() usuario: UsuarioAutenticado,
    @Body() dto: UnirseCodigoDto,
  ) {
    return this.miembrosService.unirsePorCodigo(usuario.id, dto.codigo);
  }

  @Get(':clubId/miembros')
  listarMiembros(
    @Param('clubId') clubId: string,
    @Query('categoriaId') categoriaId: string | undefined,
    @UsuarioActual() usuario: UsuarioAutenticado,
  ) {
    return this.miembrosService.listarPlantilla(clubId, usuario.id, categoriaId);
  }

  @Post(':clubId/miembros/manual')
  @HttpCode(201)
  crearMiembroManual(
    @Param('clubId') clubId: string,
    @UsuarioActual() usuario: UsuarioAutenticado,
    @Body() dto: CrearMiembroManualDto,
  ) {
    return this.miembrosService.crearMiembroManual(clubId, usuario.id, dto);
  }

  @Post(':clubId/miembros/vincular')
  @HttpCode(201)
  vincularUsuario(
    @Param('clubId') clubId: string,
    @UsuarioActual() usuario: UsuarioAutenticado,
    @Body() dto: VincularUsuarioClubDto,
  ) {
    return this.miembrosService.vincularUsuario(clubId, usuario.id, dto);
  }

  @Patch(':clubId/miembros/:miembroId')
  actualizarMiembro(
    @Param('clubId') clubId: string,
    @Param('miembroId') miembroId: string,
    @UsuarioActual() usuario: UsuarioAutenticado,
    @Body() dto: ActualizarMiembroDto,
  ) {
    return this.miembrosService.actualizarMiembro(clubId, miembroId, usuario.id, dto);
  }

  @Delete(':clubId/miembros/:miembroId')
  eliminarMiembro(
    @Param('clubId') clubId: string,
    @Param('miembroId') miembroId: string,
    @UsuarioActual() usuario: UsuarioAutenticado,
  ) {
    return this.miembrosService.eliminarMiembro(clubId, miembroId, usuario.id);
  }

  // ==========================================================================
  // Archivos del club: carpetas por jugador (documentos y comprobantes de pago)
  // ==========================================================================

  @Get(':clubId/archivos')
  listarCarpetasArchivos(
    @Param('clubId') clubId: string,
    @Query('q') q: string | undefined,
    @Query('categoriaId') categoriaId: string | undefined,
    @UsuarioActual() usuario: UsuarioAutenticado,
  ) {
    return this.archivosClubService.listarCarpetas(clubId, usuario.id, { q, categoriaId });
  }

  @Get(':clubId/miembros/:miembroId/archivos')
  listarArchivosJugador(
    @Param('clubId') clubId: string,
    @Param('miembroId') miembroId: string,
    @Query('carpeta') carpeta: string | undefined,
    @Query('q') q: string | undefined,
    @UsuarioActual() usuario: UsuarioAutenticado,
  ) {
    return this.archivosClubService.listarArchivos(clubId, miembroId, usuario.id, {
      carpeta: carpeta === 'documentos' || carpeta === 'comprobantes' ? carpeta : undefined,
      q,
    });
  }

  @Post(':clubId/miembros/:miembroId/archivos')
  @HttpCode(201)
  subirArchivoJugador(
    @Param('clubId') clubId: string,
    @Param('miembroId') miembroId: string,
    @UsuarioActual() usuario: UsuarioAutenticado,
    @Body() dto: SubirArchivoJugadorDto,
  ) {
    return this.archivosClubService.subirArchivo(clubId, miembroId, usuario.id, dto);
  }

  @Post(':clubId/miembros/:miembroId/foto')
  @HttpCode(201)
  subirFotoJugador(
    @Param('clubId') clubId: string,
    @Param('miembroId') miembroId: string,
    @UsuarioActual() usuario: UsuarioAutenticado,
    @Body() dto: SubirFotoJugadorDto,
  ) {
    return this.archivosClubService.subirFoto(clubId, miembroId, usuario.id, dto);
  }

  @Delete(':clubId/archivos/:archivoId')
  eliminarArchivoClub(
    @Param('clubId') clubId: string,
    @Param('archivoId') archivoId: string,
    @UsuarioActual() usuario: UsuarioAutenticado,
  ) {
    return this.archivosClubService.eliminarArchivo(clubId, archivoId, usuario.id);
  }

  @Get(':clubId/categorias')
  listarCategorias(
    @Param('clubId') clubId: string,
    @UsuarioActual() usuario: UsuarioAutenticado,
  ) {
    return this.clubesService.listarCategorias(clubId, usuario.id);
  }

  @Post(':clubId/categorias')
  @HttpCode(201)
  crearCategoria(
    @Param('clubId') clubId: string,
    @UsuarioActual() usuario: UsuarioAutenticado,
    @Body() dto: CrearCategoriaDto,
  ) {
    return this.clubesService.crearCategoria(clubId, usuario.id, dto);
  }

  @Patch(':clubId/categorias/:categoriaId')
  actualizarCategoria(
    @Param('clubId') clubId: string,
    @Param('categoriaId') categoriaId: string,
    @UsuarioActual() usuario: UsuarioAutenticado,
    @Body() dto: ActualizarCategoriaDto,
  ) {
    return this.clubesService.actualizarCategoria(clubId, categoriaId, usuario.id, dto);
  }

  @Delete(':clubId/categorias/:categoriaId')
  eliminarCategoria(
    @Param('clubId') clubId: string,
    @Param('categoriaId') categoriaId: string,
    @UsuarioActual() usuario: UsuarioAutenticado,
  ) {
    return this.clubesService.eliminarCategoria(clubId, categoriaId, usuario.id);
  }

  @Get(':clubId/alineaciones')
  listarAlineaciones(
    @Param('clubId') clubId: string,
    @Query('categoriaId') categoriaId: string | undefined,
    @UsuarioActual() usuario: UsuarioAutenticado,
  ) {
    return this.alineacionesService.listarAlineaciones(clubId, usuario.id, categoriaId);
  }

  @Post(':clubId/alineaciones')
  @HttpCode(201)
  crearAlineacion(
    @Param('clubId') clubId: string,
    @UsuarioActual() usuario: UsuarioAutenticado,
    @Body() dto: GuardarAlineacionDto,
  ) {
    return this.alineacionesService.crearAlineacion(clubId, usuario.id, dto);
  }

  @Patch(':clubId/alineaciones/:alineacionId/principal')
  marcarAlineacionPrincipal(
    @Param('clubId') clubId: string,
    @Param('alineacionId') alineacionId: string,
    @UsuarioActual() usuario: UsuarioAutenticado,
  ) {
    return this.alineacionesService.marcarPrincipal(clubId, alineacionId, usuario.id);
  }

  @Patch(':clubId/alineaciones/:alineacionId')
  actualizarAlineacion(
    @Param('clubId') clubId: string,
    @Param('alineacionId') alineacionId: string,
    @UsuarioActual() usuario: UsuarioAutenticado,
    @Body() dto: GuardarAlineacionDto,
  ) {
    return this.alineacionesService.actualizarAlineacion(clubId, alineacionId, usuario.id, dto);
  }

  @Delete(':clubId/alineaciones/:alineacionId')
  eliminarAlineacion(
    @Param('clubId') clubId: string,
    @Param('alineacionId') alineacionId: string,
    @UsuarioActual() usuario: UsuarioAutenticado,
  ) {
    return this.alineacionesService.eliminarAlineacion(clubId, alineacionId, usuario.id);
  }

  @Get(':idOSlug')
  obtener(
    @Param('idOSlug') idOSlug: string,
    @UsuarioActual() usuario: UsuarioAutenticado,
  ) {
    return this.clubesService.obtenerPorIdOSlug(idOSlug, usuario.id);
  }

  @Patch(':id')
  actualizar(
    @Param('id') id: string,
    @UsuarioActual() usuario: UsuarioAutenticado,
    @Body() dto: ActualizarClubDto,
  ) {
    return this.clubesService.actualizarClub(id, usuario.id, dto);
  }
}
