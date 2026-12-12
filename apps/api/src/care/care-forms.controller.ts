import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post, Query } from '@nestjs/common';
import type { RequestUser } from '@growthplug-care/shared-types';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { RequirePermission } from '../common/decorators/require-permission.decorator';
import { CareFormsService } from './care-forms.service';
import { CareFormScopeDto, CreateCareFormCategoryDto, CreateCareFormDto, CustomiseCareFormDto, ListCareFormsDto, UpdateCareFormCategoryDto, UpdateCareFormDto } from './dto/care-form.dto';

/** The form builder. Reading needs a clinical permission; changing forms needs clinical:configure for the home or organisation. */
@Controller('care/forms')
export class CareFormsController {
  constructor(private readonly forms: CareFormsService) {}

  @Get('categories')
  @RequirePermission('clinical', 'view')
  categories(@CurrentUser() user: RequestUser, @Query() query: CareFormScopeDto) {
    return this.forms.categories(user, query.careHomeId);
  }

  @Post('categories')
  @RequirePermission('clinical', 'configure')
  createCategory(@CurrentUser() user: RequestUser, @Body() dto: CreateCareFormCategoryDto) {
    return this.forms.createCategory(user, dto);
  }

  @Patch('categories/:id')
  @RequirePermission('clinical', 'configure')
  updateCategory(@CurrentUser() user: RequestUser, @Param('id') id: string, @Body() dto: UpdateCareFormCategoryDto) {
    return this.forms.updateCategory(user, id, dto);
  }

  @Delete('categories/:id')
  @RequirePermission('clinical', 'configure')
  removeCategory(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    return this.forms.removeCategory(user, id);
  }

  @Post('defaults')
  @HttpCode(200)
  @RequirePermission('clinical', 'configure')
  defaults(@CurrentUser() user: RequestUser) {
    return this.forms.installDefaults(user);
  }

  @Get()
  @RequirePermission('clinical', 'view')
  list(@CurrentUser() user: RequestUser, @Query() query: ListCareFormsDto) {
    return this.forms.list(user, query);
  }

  @Post()
  @RequirePermission('clinical', 'configure')
  create(@CurrentUser() user: RequestUser, @Body() dto: CreateCareFormDto) {
    return this.forms.create(user, dto);
  }

  @Get(':id/history')
  @RequirePermission('clinical', 'view')
  history(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    return this.forms.history(user, id);
  }

  @Get(':id')
  @RequirePermission('clinical', 'view')
  get(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    return this.forms.get(user, id);
  }

  @Patch(':id')
  @RequirePermission('clinical', 'configure')
  update(@CurrentUser() user: RequestUser, @Param('id') id: string, @Body() dto: UpdateCareFormDto) {
    return this.forms.update(user, id, dto);
  }

  @Post(':id/publish')
  @HttpCode(200)
  @RequirePermission('clinical', 'configure')
  publish(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    return this.forms.publish(user, id);
  }

  @Post(':id/customise')
  @RequirePermission('clinical', 'configure')
  customise(@CurrentUser() user: RequestUser, @Param('id') id: string, @Body() dto: CustomiseCareFormDto) {
    return this.forms.customise(user, id, dto.careHomeId);
  }

  @Post(':id/hide')
  @HttpCode(200)
  @RequirePermission('clinical', 'configure')
  hide(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    return this.forms.setHidden(user, id, true);
  }

  @Post(':id/show')
  @HttpCode(200)
  @RequirePermission('clinical', 'configure')
  show(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    return this.forms.setHidden(user, id, false);
  }

  @Delete(':id')
  @RequirePermission('clinical', 'configure')
  remove(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    return this.forms.remove(user, id);
  }
}
