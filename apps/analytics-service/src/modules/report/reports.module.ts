import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { OutboxModule } from '../../events/outbox/outbox.module';
import { InternalApiKeyGuard } from '../../guards/internal-key.guard';
import { FixturesModule } from '../fixtures/fixtures.module';
import { ReportsController } from './reports.controller';
import { ReportsRepository } from './reports.repository';
import { ReportsService } from './reports.service';

@Module({
  imports: [ConfigModule, FixturesModule, OutboxModule],
  controllers: [ReportsController],
  providers: [InternalApiKeyGuard, ReportsService, ReportsRepository],
  exports: [ReportsService],
})
export class ReportsModule {}
