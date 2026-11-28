import { Body, Controller, Post } from '@nestjs/common';
import { StorageService } from './storage.service';
import { SolicitarPresignedUrlDto } from './dto/presigned-url.dto';
import { UsuarioActual } from '../auth/decoradores/usuario-actual.decorador';
import type { UsuarioAutenticado } from '../auth/tipos';

@Controller('storage')
export class StorageController {
  constructor(private readonly storageService: StorageService) {}

  @Post('presigned-url')
  async obtenerPresignedUrl(
    @UsuarioActual() usuario: UsuarioAutenticado,
    @Body() dto: SolicitarPresignedUrlDto,
  ) {
    return this.storageService.generarPresignedUrl(
      usuario.id,
      dto.nombreArchivo,
      dto.tipoMime,
      dto.tamanoBytes,
      dto.proposito,
    );
  }
}
