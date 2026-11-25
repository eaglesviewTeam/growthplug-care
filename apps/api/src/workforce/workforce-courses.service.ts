import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '@growthplug-care/db';
import { TRAINING_SOURCES, matchesAudience, type Audience, type Paginated, type RequestUser, type TrainingCourseView } from '@growthplug-care/shared-types';
import { AuditService } from '../audit/audit.service';
import { Pagination } from '../common/dto/pagination.dto';
import { CreatorHelper } from '../common/helpers/creator.helper';
import { enumFilter, scopeToOrganisation, searchFilter } from '../common/helpers/organisation-scope.helper';
import { ASSESSED_EMPLOYMENT_STATUSES, MAX_ASSESSED_PEOPLE } from './constants/workforce.constants';
import { ListCoursesDto, SaveCourseDto } from './dto/workforce.dto';
import { toCourseView } from './helpers/workforce.mapper';
import { WorkforcePeopleService } from './workforce-people.service';

/** The catalogue of training the organisation expects, and who each course is aimed at. */
@Injectable()
export class WorkforceCoursesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly people: WorkforcePeopleService,
  ) {}

  async list(user: RequestUser, query: ListCoursesDto): Promise<Paginated<TrainingCourseView>> {
    const where = {
      ...scopeToOrganisation(user.organisationId),
      ...enumFilter(query.source, TRAINING_SOURCES, 'source'),
      ...(query.category ? { category: query.category } : {}),
      ...(query.active === 'true' ? { isActive: true } : query.active === 'false' ? { isActive: false } : {}),
      ...searchFilter(query.search, ['name', 'code']),
    };
    const [rows, total] = await Promise.all([
      this.prisma.trainingCourse.findMany({ where, orderBy: [{ isActive: 'desc' }, { name: 'asc' }], skip: query.skip, take: query.limit }),
      this.prisma.trainingCourse.count({ where }),
    ]);
    const counts = await this.requiredCounts(user.organisationId, rows.map((row) => ({ id: row.id, audience: row.audience as Audience, isMandatory: row.isMandatory })));
    return Pagination.of(rows.map((row) => toCourseView(row, counts.get(row.id) ?? 0)), total, query) as unknown as Paginated<TrainingCourseView>;
  }

  async create(user: RequestUser, dto: SaveCourseDto): Promise<TrainingCourseView> {
    await this.assertAudience(user.organisationId, dto.audience);
    const code = dto.code.trim().toUpperCase();
    if (await this.prisma.trainingCourse.count({ where: scopeToOrganisation(user.organisationId, { code }) })) throw new ConflictException('A course with that code already exists.');
    const row = await this.prisma.trainingCourse.create({ data: { ...this.data(dto), organisationId: user.organisationId, code, createdBy: CreatorHelper.resolve(user) } });
    await this.audit.record(user, { action: 'workforce.course.created', entityType: 'TrainingCourse', entityId: row.id });
    return toCourseView(row, (await this.requiredCounts(user.organisationId, [{ id: row.id, audience: row.audience as Audience, isMandatory: row.isMandatory }])).get(row.id) ?? 0);
  }

  async update(user: RequestUser, id: string, dto: SaveCourseDto): Promise<TrainingCourseView> {
    const existing = await this.require(user, id);
    await this.assertAudience(user.organisationId, dto.audience);
    const code = dto.code.trim().toUpperCase();
    if (code !== existing.code && (await this.prisma.trainingCourse.count({ where: scopeToOrganisation(user.organisationId, { code }) }))) throw new ConflictException('A course with that code already exists.');
    const row = await this.prisma.trainingCourse.update({ where: { id }, data: { ...this.data(dto), code, updatedBy: CreatorHelper.resolve(user) } });
    await this.audit.record(user, { action: 'workforce.course.updated', entityType: 'TrainingCourse', entityId: id });
    return toCourseView(row, (await this.requiredCounts(user.organisationId, [{ id: row.id, audience: row.audience as Audience, isMandatory: row.isMandatory }])).get(row.id) ?? 0);
  }

  /** A course with completions is retired, never deleted, so history keeps its meaning. */
  async retire(user: RequestUser, id: string): Promise<void> {
    await this.require(user, id);
    await this.prisma.trainingCourse.update({ where: { id }, data: { isActive: false, updatedBy: CreatorHelper.resolve(user) } });
    await this.audit.record(user, { action: 'workforce.course.retired', entityType: 'TrainingCourse', entityId: id });
  }

  async require(user: RequestUser, id: string) {
    const row = await this.prisma.trainingCourse.findFirst({ where: scopeToOrganisation(user.organisationId, { id }) });
    if (!row) throw new NotFoundException('That course was not found.');
    return row;
  }

  /** How many people each course currently applies to. */
  private async requiredCounts(organisationId: string, courses: Array<{ id: string; audience: Audience; isMandatory: boolean }>): Promise<Map<string, number>> {
    const users = await this.prisma.user.findMany({
      where: { organisationId, accountStatus: { not: 'DEACTIVATED' }, employmentStatus: { in: [...ASSESSED_EMPLOYMENT_STATUSES] as never[] } },
      select: { id: true, jobTitle: true, departmentId: true },
      take: MAX_ASSESSED_PEOPLE,
    });
    const placements = await this.people.placements(organisationId, users.map((entry) => entry.id));
    const subjects = users.map((entry) => {
      const placement = placements.get(entry.id);
      return { jobTitle: entry.jobTitle, departmentId: entry.departmentId, roleKeys: placement?.roleKeys ?? [], careHomeIds: placement?.homes.map((home) => home.id) ?? [] };
    });
    return new Map(courses.map((course) => [course.id, course.isMandatory ? subjects.filter((subject) => matchesAudience(course.audience, subject)).length : 0]));
  }

  private data(dto: SaveCourseDto) {
    return {
      name: dto.name.trim(),
      description: dto.description?.trim() || null,
      category: dto.category?.trim() || null,
      validityMonths: dto.validityMonths ?? null,
      isMandatory: dto.isMandatory ?? true,
      audience: (dto.audience ?? {}) as object,
      source: (dto.source ?? 'MANUAL') as never,
      externalCode: dto.externalCode?.trim() || null,
      isActive: dto.isActive ?? true,
    };
  }

  private async assertAudience(organisationId: string, audience: Audience | undefined): Promise<void> {
    if (!audience) return;
    const departments = [...new Set(audience.departmentIds ?? [])];
    const homes = [...new Set(audience.careHomeIds ?? [])];
    if (departments.length && (await this.prisma.department.count({ where: { organisationId, id: { in: departments } } })) !== departments.length) throw new BadRequestException('One of the selected departments does not exist.');
    if (homes.length && (await this.prisma.careHome.count({ where: { organisationId, id: { in: homes } } })) !== homes.length) throw new BadRequestException('One of the selected care homes does not exist.');
  }
}
