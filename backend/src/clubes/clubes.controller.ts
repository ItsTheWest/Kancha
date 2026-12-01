import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
} from '@nestjs/common';
import { UsuarioActual } from '../auth/decoradores/usuario-actual.decorador';
import type { UsuarioAutenticado } from '../auth/tipos';
import { ClubesService } from './clubes.service';
import { ActualizarCategoriaDto } from './dto/actualizar-categoria.dto';
import { ActualizarClubDto } from './dto/actualizar-club.dto';
import { CrearCategoriaDto } from './dto/crear-categoria.dto';
import { CrearClubDto } from './dto/crear-club.dto';

@Controller('clubes')
export class ClubesController {
  constructor(private readonly clubesService: ClubesService) {}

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
