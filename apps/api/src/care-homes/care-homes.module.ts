import { Module } from '@nestjs/common';
import { CareHomeBuddyNotesService } from './care-home-buddy-notes.service';
import { CareHomesController } from './care-homes.controller';
import { CareHomesService } from './care-homes.service';
import { CqcRegisterService } from './cqc-register.service';

@Module({ controllers: [CareHomesController], providers: [CareHomesService, CareHomeBuddyNotesService, CqcRegisterService], exports: [CareHomesService] })
export class CareHomesModule {}
