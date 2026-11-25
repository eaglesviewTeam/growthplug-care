import { Module } from '@nestjs/common';
import { ImportCommitService } from './import-commit.service';
import { ImportLookupsService } from './import-lookups.service';
import { ImportValidationService } from './import-validation.service';
import { ImportsController } from './imports.controller';
import { ImportsService } from './imports.service';

@Module({ controllers: [ImportsController], providers: [ImportsService, ImportValidationService, ImportCommitService, ImportLookupsService] })
export class ImportsModule {}
