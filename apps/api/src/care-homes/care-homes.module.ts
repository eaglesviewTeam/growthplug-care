import { Module } from '@nestjs/common';
import { CareHomesController } from './care-homes.controller';
import { CareHomesService } from './care-homes.service';

@Module({ controllers: [CareHomesController], providers: [CareHomesService] })
export class CareHomesModule {}
