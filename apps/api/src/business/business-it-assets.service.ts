import { Injectable } from '@nestjs/common';
import { PrismaService } from '@growthplug-care/db';
import type { ItAssetView, Paginated, RequestUser } from '@growthplug-care/shared-types';
import { Pagination } from '../common/dto/pagination.dto';
import { scopeToOrganisation, searchFilter } from '../common/helpers/organisation-scope.helper';
import { IT_ASSET_CATEGORY, WARRANTY_EXPIRING_DAYS } from './constants/business.constants';
import { ListItAssetsDto } from './dto/business.dto';
import { homeOrOrganisationWhere } from './helpers/business-scope.helper';
import { HOME_NAME, toItAssetView } from './helpers/business.mapper';

const DAY = 86_400_000;

/** A read-only view of the IT equipment held in the asset register. Assets are managed in Assets and premises. */
@Injectable()
export class BusinessItAssetsService {
  constructor(private readonly prisma: PrismaService) {}

  async list(user: RequestUser, query: ListItAssetsDto): Promise<Paginated<ItAssetView>> {
    const today = new Date(new Date().setUTCHours(0, 0, 0, 0));
    const where = {
      ...scopeToOrganisation(user.organisationId),
      ...homeOrOrganisationWhere(user, 'business:view'),
      category: IT_ASSET_CATEGORY as never,
      ...(query.careHomeId ? { careHomeId: query.careHomeId } : {}),
      ...(query.warranty === 'EXPIRED' ? { warrantyExpiry: { lt: today } } : {}),
      ...(query.warranty === 'EXPIRING' ? { warrantyExpiry: { gte: today, lte: new Date(today.getTime() + WARRANTY_EXPIRING_DAYS * DAY) } } : {}),
      ...searchFilter(query.search, ['name', 'reference', 'serialNumber', 'manufacturer']),
    };
    const [rows, total] = await Promise.all([
      this.prisma.asset.findMany({ where, include: HOME_NAME, orderBy: [{ warrantyExpiry: { sort: 'asc', nulls: 'last' } }, { name: 'asc' }], skip: query.skip, take: query.limit }),
      this.prisma.asset.count({ where }),
    ]);
    return Pagination.of(rows.map((row) => toItAssetView(row)), total, query) as unknown as Paginated<ItAssetView>;
  }
}
