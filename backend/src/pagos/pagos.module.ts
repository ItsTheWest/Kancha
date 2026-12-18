import { Module } from '@nestjs/common';
import { ClubesModule } from '../clubes/clubes.module';
import { DatabaseModule } from '../database/database.module';
import { StorageModule } from '../storage/storage.module';
import { AuditoriaService } from './auditoria.service';
import { CargosService } from './cargos.service';
import { CobrosService } from './cobros.service';
import { ConceptosService } from './conceptos.service';
import { EstadisticasService } from './estadisticas.service';
import { GastosService } from './gastos.service';
import { PagosController } from './pagos.controller';
import { PagosService } from './pagos.service';
import { TasasService } from './tasas.service';

@Module({
  imports: [DatabaseModule, StorageModule, ClubesModule],
  controllers: [PagosController],
  providers: [
    AuditoriaService,
    TasasService,
    CobrosService,
    ConceptosService,
    CargosService,
    PagosService,
    GastosService,
    EstadisticasService,
  ],
  exports: [TasasService, ConceptosService, PagosService],
})
export class PagosModule {}
