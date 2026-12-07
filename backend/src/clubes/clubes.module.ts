import { Module } from '@nestjs/common';
import { DatabaseModule } from '../database/database.module';
import { StorageModule } from '../storage/storage.module';
import { AlineacionesService } from './alineaciones.service';
import { ArchivosClubService } from './archivos-club.service';
import { ClubesController } from './clubes.controller';
import { ClubesService } from './clubes.service';
import { MiembrosService } from './miembros.service';

@Module({
  imports: [DatabaseModule, StorageModule],
  controllers: [ClubesController],
  providers: [ClubesService, MiembrosService, AlineacionesService, ArchivosClubService],
  exports: [ClubesService, MiembrosService, AlineacionesService, ArchivosClubService],
})
export class ClubesModule {}
