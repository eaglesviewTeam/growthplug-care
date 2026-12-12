import { Injectable } from '@nestjs/common';
import { PrismaService } from '@growthplug-care/db';
import type { MedicationRegisterRow, Paginated, RequestUser } from '@growthplug-care/shared-types';
import { AccessService } from '../access/access.service';
import { Pagination } from '../common/dto/pagination.dto';
import { scopeToOrganisation } from '../common/helpers/organisation-scope.helper';
import { ListMedicationsDto } from './dto/medication-register.dto';
import { toMedication } from './helpers/care-journey.mapper';

/** The medicines prescribed across the homes the person may see. */
@Injectable()
export class CareMedicationRegisterService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: AccessService,
  ) {}

  async list(user: RequestUser, query: ListMedicationsDto): Promise<Paginated<MedicationRegisterRow>> {
    const search = query.search?.trim();
    const where = {
      ...scopeToOrganisation(user.organisationId as string, {}),
      ...this.access.homeFilter(user, 'clinical:view'),
      ...(query.careHomeId ? { careHomeId: query.careHomeId } : {}),
      ...(query.residentId ? { residentId: query.residentId } : {}),
      ...(query.state === 'stopped' ? { stoppedAt: { not: null } } : query.state === 'current' ? { stoppedAt: null } : {}),
      ...(search ? { name: { contains: search, mode: 'insensitive' as const } } : {}),
    };
    const [rows, total] = await Promise.all([
      this.prisma.residentMedication.findMany({ where: where as never, orderBy: [{ name: 'asc' }, { createdAt: 'desc' }], skip: query.skip, take: query.limit }),
      this.prisma.residentMedication.count({ where: where as never }),
    ]);
    const [residents, homes] = await Promise.all([
      this.prisma.resident.findMany({ where: { id: { in: [...new Set(rows.map((row) => row.residentId))] } }, select: { id: true, firstName: true, lastName: true } }),
      this.prisma.careHome.findMany({ where: { id: { in: [...new Set(rows.map((row) => row.careHomeId))] } }, select: { id: true, name: true } }),
    ]);
    const residentNames = new Map(residents.map((row) => [row.id, `${row.firstName} ${row.lastName}`.trim()]));
    const homeNames = new Map(homes.map((row) => [row.id, row.name]));
    const data = rows.map((row) => ({ ...toMedication(row), residentId: row.residentId, residentName: residentNames.get(row.residentId) ?? 'Resident', careHomeId: row.careHomeId, careHomeName: homeNames.get(row.careHomeId) ?? null }));
    return Pagination.of(data, total, query) as unknown as Paginated<MedicationRegisterRow>;
  }
}
