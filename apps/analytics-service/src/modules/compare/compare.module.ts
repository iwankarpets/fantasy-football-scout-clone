import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { InternalApiKeyGuard } from '../../guards/internal-key.guard';
import { CompareController } from './compare.controller';
import { CompareService } from './compare.service';
import { CompareRepository } from './compare.repository';

@Module({
  imports: [ConfigModule],
  controllers: [CompareController],
  providers: [InternalApiKeyGuard, CompareService, CompareRepository],
})
export class CompareModule {}
