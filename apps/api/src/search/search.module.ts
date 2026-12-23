import { Module } from '@nestjs/common';
import { ActionsModule } from '../actions/actions.module';
import { AuditsModule } from '../audits/audits.module';
import { CareHomesModule } from '../care-homes/care-homes.module';
import { ComplaintsModule } from '../complaints/complaints.module';
import { DocumentsModule } from '../documents/documents.module';
import { IncidentsModule } from '../incidents/incidents.module';
import { ResidentsModule } from '../residents/residents.module';
import { RisksModule } from '../risks/risks.module';
import { SearchController } from './search.controller';
import { SearchService } from './search.service';

@Module({
  imports: [DocumentsModule, ActionsModule, AuditsModule, IncidentsModule, ComplaintsModule, RisksModule, ResidentsModule, CareHomesModule],
  controllers: [SearchController],
  providers: [SearchService],
})
export class SearchModule {}
