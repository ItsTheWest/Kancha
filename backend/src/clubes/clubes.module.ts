import { Module } from '@nestjs/common';
import { DatabaseModule } from '../database/database.module';
import { ClubesController } from './clubes.controller';
import { ClubesService } from './clubes.service';
import { MiembrosService } from './miembros.service';

@Module({
  imports: [DatabaseModule],
  controllers: [ClubesController],
  providers: [ClubesService, MiembrosService],
  exports: [ClubesService, MiembrosService],
})
export class ClubesModule {}
