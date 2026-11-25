import { Module } from '@nestjs/common';
import { SafeguardingController } from './safeguarding.controller';
import { SafeguardingHistoryService } from './safeguarding-history.service';
import { SafeguardingService } from './safeguarding.service';

@Module({ controllers: [SafeguardingController], providers: [SafeguardingService, SafeguardingHistoryService], exports: [SafeguardingService] })
export class SafeguardingModule {}
