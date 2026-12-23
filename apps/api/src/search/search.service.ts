import { Injectable, Logger } from '@nestjs/common';
import { SEARCH_RESULTS_PER_GROUP, homeScopeFor, type PermissionKey, type RequestUser, type SearchGroup, type SearchGroupResult, type SearchHit, type SearchResults } from '@growthplug-care/shared-types';
import { ActionsService } from '../actions/actions.service';
import { ListActionsDto } from '../actions/dto/action.dto';
import { AuditsService } from '../audits/audits.service';
import { ListAuditsDto } from '../audits/dto/audit.dto';
import { CareHomesService } from '../care-homes/care-homes.service';
import { ListCareHomesDto } from '../care-homes/dto/care-home.dto';
import { ComplaintsService } from '../complaints/complaints.service';
import { ListComplaintsDto } from '../complaints/dto/complaint.dto';
import { DocumentsService } from '../documents/documents.service';
import { ListDocumentsDto } from '../documents/dto/document.dto';
import { IncidentsService } from '../incidents/incidents.service';
import { ListIncidentsDto } from '../incidents/dto/incident.dto';
import { ListResidentsDto } from '../residents/dto/resident.dto';
import { ResidentsService } from '../residents/residents.service';
import { ListRisksDto } from '../risks/dto/risk.dto';
import { RisksService } from '../risks/risks.service';

type Finder = (user: RequestUser, search: string) => Promise<SearchHit[]>;

interface SearchSource {
  group: SearchGroup;
  /** Needs any one of these, the same as the page that lists these records. */
  anyOf: PermissionKey[];
  find: Finder;
}

const queryFor = <Dto extends object>(Type: new () => Dto, search: string): Dto => Object.assign(new Type(), { search, limit: SEARCH_RESULTS_PER_GROUP });
const paired = (...parts: Array<string | null | undefined>) => parts.filter(Boolean).join(' · ');

/**
 * Looks through the records a person can already open. Each kind runs through the same list the page itself uses, so
 * its access rules (the person's homes, confidentiality, "only my own") apply exactly, and it is only asked at all if
 * the person holds the permission that page needs. One kind failing never breaks the rest.
 */
@Injectable()
export class SearchService {
  private readonly logger = new Logger(SearchService.name);
  private readonly sources: SearchSource[];

  constructor(
    documents: DocumentsService,
    actions: ActionsService,
    audits: AuditsService,
    incidents: IncidentsService,
    complaints: ComplaintsService,
    risks: RisksService,
    residents: ResidentsService,
    careHomes: CareHomesService,
  ) {
    this.sources = [
      { group: 'DOCUMENT', anyOf: ['document:view'], find: async (user, search) => (await documents.list(user, queryFor(ListDocumentsDto, search))).data.map((row) => ({ id: row.id, title: row.title, subtitle: paired(row.reference, row.categoryName), href: `/documents/detail/?id=${row.id}` })) },
      { group: 'ACTION', anyOf: ['correctiveAction:view', 'correctiveAction:submit'], find: async (user, search) => (await actions.list(user, queryFor(ListActionsDto, search))).data.map((row) => ({ id: row.id, title: row.title, subtitle: paired(row.reference, row.careHomeName), href: `/actions/detail/?id=${row.id}` })) },
      { group: 'AUDIT', anyOf: ['audit:view'], find: async (user, search) => (await audits.list(user, queryFor(ListAuditsDto, search))).data.map((row) => ({ id: row.id, title: row.title, subtitle: row.reference, href: `/audits/detail/?id=${row.id}` })) },
      { group: 'INCIDENT', anyOf: ['incident:view'], find: async (user, search) => (await incidents.list(user, queryFor(ListIncidentsDto, search))).data.map((row) => ({ id: row.id, title: row.title, subtitle: row.reference, href: `/incidents/detail/?id=${row.id}` })) },
      { group: 'COMPLAINT', anyOf: ['complaint:view'], find: async (user, search) => (await complaints.list(user, queryFor(ListComplaintsDto, search))).data.map((row) => ({ id: row.id, title: paired(row.category, row.complainantName), subtitle: paired(row.reference, row.careHomeName), href: `/complaints/detail/?id=${row.id}` })) },
      { group: 'RISK', anyOf: ['risk:view'], find: async (user, search) => (await risks.list(user, queryFor(ListRisksDto, search))).data.map((row) => ({ id: row.id, title: row.title, subtitle: paired(row.reference, row.careHomeName), href: `/risks/detail/?id=${row.id}` })) },
      { group: 'RESIDENT', anyOf: ['resident:view'], find: async (user, search) => (await residents.list(user, queryFor(ListResidentsDto, search))).data.map((row) => ({ id: row.id, title: row.displayName, subtitle: paired(row.reference, row.careHomeName), href: `/residents/detail/?id=${row.id}` })) },
      { group: 'CARE_HOME', anyOf: ['careHome:view'], find: async (user, search) => (await careHomes.list(user, queryFor(ListCareHomesDto, search))).data.map((row) => ({ id: row.id, title: row.name, subtitle: paired(row.code, row.postcode), href: `/administration/care-homes/edit/?id=${row.id}` })) },
    ];
  }

  async search(user: RequestUser, search: string): Promise<SearchResults> {
    const allowed = this.sources.filter((source) => source.anyOf.some((key) => { const scope = homeScopeFor(user.access, key); return scope.all || scope.homeIds.length > 0; }));
    const found = await Promise.all(allowed.map(async (source): Promise<SearchGroupResult | null> => {
      try {
        const hits = await source.find(user, search);
        return hits.length ? { group: source.group, hits } : null;
      } catch (error) {
        this.logger.warn(`Search of ${source.group} failed: ${error instanceof Error ? error.name : 'error'}`);
        return null;
      }
    }));
    return { query: search, groups: found.filter((entry): entry is SearchGroupResult => !!entry) };
  }
}
