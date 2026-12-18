import { Module } from '@nestjs/common';
import { ClubesModule } from '../clubes/clubes.module';
import { TorneosController } from './torneos.controller';
import { TorneosService } from './torneos.service';

@Module({
  imports: [ClubesModule],
  controllers: [TorneosController],
  providers: [TorneosService],
})
export class TorneosModule {}
