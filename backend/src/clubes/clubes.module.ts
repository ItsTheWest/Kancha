import { Module } from '@nestjs/common';
import { DatabaseModule } from '../database/database.module';
import { AlineacionesService } from './alineaciones.service';
import { ClubesController } from './clubes.controller';
import { ClubesService } from './clubes.service';
import { MiembrosService } from './miembros.service';

@Module({
  imports: [DatabaseModule],
  controllers: [ClubesController],
  providers: [ClubesService, MiembrosService, AlineacionesService],
  exports: [ClubesService, MiembrosService, AlineacionesService],
})
export class ClubesModule {}
