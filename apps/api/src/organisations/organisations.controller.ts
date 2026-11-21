import { Body, Controller, Get, Param, Patch, Post, Query } from '@nestjs/common';
import type { RequestUser } from '@growthplug-care/shared-types';
import { AccountType } from '../common/decorators/account-type.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { RequirePermission } from '../common/decorators/require-permission.decorator';
import { PaginationOptionsDto } from '../common/dto/pagination.dto';
import {
  CreateOrganisationDto,
  UpdateOrganisationDto,
  UpdateOrganisationModulesDto,
  UpdateOrganisationStatusDto,
} from './dto/organisation.dto';
import { OrganisationsService } from './organisations.service';

/** The signed-in user's own organisation. */
@Controller('organisation')
export class OrganisationController {
  constructor(private readonly organisations: OrganisationsService) {}

  @Get()
  @RequirePermission('organisation', 'view')
  get(@CurrentUser() user: RequestUser) {
    return this.organisations.getOwn(user.organisationId);
  }

  @Patch()
  @RequirePermission('organisation', 'edit', 'organisation')
  update(@CurrentUser() user: RequestUser, @Body() dto: UpdateOrganisationDto) {
    return this.organisations.updateOwn(user, dto);
  }
}

/** Platform operators managing every organisation. */
@AccountType('admin')
@Controller('admin/organisations')
export class AdminOrganisationsController {
  constructor(private readonly organisations: OrganisationsService) {}

  @Get()
  list(@Query() query: PaginationOptionsDto) {
    return this.organisations.listForPlatform(query);
  }

  @Post()
  create(@CurrentUser() admin: RequestUser, @Body() dto: CreateOrganisationDto) {
    return this.organisations.create(admin, dto);
  }

  @Patch(':id/status')
  setStatus(@CurrentUser() admin: RequestUser, @Param('id') id: string, @Body() dto: UpdateOrganisationStatusDto) {
    return this.organisations.setStatus(admin, id, dto);
  }

  @Patch(':id/modules')
  setModules(@CurrentUser() admin: RequestUser, @Param('id') id: string, @Body() dto: UpdateOrganisationModulesDto) {
    return this.organisations.setModules(admin, id, dto);
  }
}
