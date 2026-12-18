import { Module } from '@nestjs/common';
import { AuthModule } from './auth/auth.module';
import { ClubesModule } from './clubes/clubes.module';
import { DatabaseModule } from './database/database.module';
import { HealthController } from './health/health.controller';
import { PagosModule } from './pagos/pagos.module';
import { PerfilModule } from './perfil/perfil.module';
import { RedisModule } from './redis/redis.module';
import { StorageModule } from './storage/storage.module';
import { TorneosModule } from './torneos/torneos.module';

@Module({
  imports: [
    DatabaseModule,
    RedisModule,
    AuthModule,
    ClubesModule,
    StorageModule,
    PerfilModule,
    PagosModule,
    TorneosModule,
  ],
  controllers: [HealthController],
})
export class AppModule {}
