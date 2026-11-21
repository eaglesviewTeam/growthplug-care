import { Module } from '@nestjs/common';
import { AdminOrganisationsController, OrganisationController } from './organisations.controller';
import { OrganisationsService } from './organisations.service';

@Module({ controllers: [OrganisationController, AdminOrganisationsController], providers: [OrganisationsService] })
export class OrganisationsModule {}
