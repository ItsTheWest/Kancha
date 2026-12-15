import { Body, Controller, Get, Param, Patch, Post } from '@nestjs/common';
import { PerfilService } from './perfil.service';
import { UsuarioActual } from '../auth/decoradores/usuario-actual.decorador';
import { Publico } from '../auth/decoradores/publico.decorador';
import type { UsuarioAutenticado } from '../auth/tipos';
import { ActualizarPerfilDto } from './dto/actualizar-perfil.dto';
import { VerificarAdultoDto } from './dto/verificar-adulto.dto';
import { VerificarMenorDto } from './dto/verificar-menor.dto';

@Controller('perfil')
export class PerfilController {
  constructor(private readonly perfilService: PerfilService) {}

  @Get()
  async obtenerMiPerfil(@UsuarioActual() usuario: UsuarioAutenticado) {
    return this.perfilService.obtenerPerfil(usuario.id);
  }

  @Patch()
  async actualizarMiPerfil(
    @UsuarioActual() usuario: UsuarioAutenticado,
    @Body() dto: ActualizarPerfilDto,
  ) {
    return this.perfilService.actualizarPerfil(usuario.id, dto);
  }

  @Post('verificar/adulto')
  async verificarAdulto(
    @UsuarioActual() usuario: UsuarioAutenticado,
    @Body() dto: VerificarAdultoDto,
  ) {
    return this.perfilService.verificarAdulto(usuario.id, dto);
  }

  @Post('verificar/menor')
  async verificarMenor(
    @UsuarioActual() usuario: UsuarioAutenticado,
    @Body() dto: VerificarMenorDto,
  ) {
    return this.perfilService.verificarMenor(usuario.id, dto);
  }

  @Publico()
  @Get('publico/:codigoPublico')
  async obtenerPerfilPublico(@Param('codigoPublico') codigoPublico: string) {
    return this.perfilService.obtenerPorCodigoPublico(codigoPublico);
  }
}
