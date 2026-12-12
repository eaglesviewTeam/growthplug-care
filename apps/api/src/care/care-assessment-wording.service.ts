import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '@growthplug-care/db';
import {
  ASSESSMENT_DEFINITIONS,
  ASSESSMENT_TYPES,
  applyAssessmentWording,
  assessmentWordingProblems,
  trimAssessmentWording,
  type AssessmentDefinition,
  type AssessmentType,
  type AssessmentWording,
  type AssessmentWordingView,
  type RequestUser,
} from '@growthplug-care/shared-types';
import { AuditService } from '../audit/audit.service';
import { SaveAssessmentWordingDto } from './dto/assessment-wording.dto';

const ENTITY = 'CareAssessmentWording';

/** A home's own words for the assessment tools. Only words: scoring stays in code. */
@Injectable()
export class CareAssessmentWordingService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditLog: AuditService,
  ) {}

  /** The home's wording by tool. */
  async forOrganisation(organisationId: string): Promise<Map<AssessmentType, AssessmentWording>> {
    const rows = await this.prisma.careAssessmentWording.findMany({ where: { organisationId } });
    return new Map(rows.map((row) => [row.assessmentType as AssessmentType, row.wording as AssessmentWording]));
  }

  /** Every tool with the home's words laid over it. */
  async definitions(organisationId: string): Promise<AssessmentDefinition[]> {
    const wording = await this.forOrganisation(organisationId);
    return ASSESSMENT_TYPES.map((type) => applyAssessmentWording(ASSESSMENT_DEFINITIONS[type], wording.get(type)));
  }

  async definition(organisationId: string, type: AssessmentType): Promise<AssessmentDefinition> {
    const row = await this.prisma.careAssessmentWording.findUnique({ where: { organisationId_assessmentType: { organisationId, assessmentType: type } } });
    return applyAssessmentWording(ASSESSMENT_DEFINITIONS[type], row?.wording as AssessmentWording | undefined);
  }

  /** The wording screen: the words in use beside the built-in words, and the points for reference. */
  async list(user: RequestUser): Promise<AssessmentWordingView[]> {
    const wording = await this.forOrganisation(user.organisationId as string);
    return ASSESSMENT_TYPES.filter((type) => !ASSESSMENT_DEFINITIONS[type].freeForm).map((type) => this.view(type, wording.get(type)));
  }

  async save(user: RequestUser, typeText: string, dto: SaveAssessmentWordingDto): Promise<AssessmentWordingView[]> {
    const type = this.requireType(typeText);
    const base = ASSESSMENT_DEFINITIONS[type];
    const problems = assessmentWordingProblems(base, dto);
    if (problems.length) throw new BadRequestException(problems.join(' '));
    const organisationId = user.organisationId as string;
    const trimmed = trimAssessmentWording(base, dto);
    if (!trimmed) {
      await this.prisma.careAssessmentWording.deleteMany({ where: { organisationId, assessmentType: type } });
    } else {
      await this.prisma.careAssessmentWording.upsert({
        where: { organisationId_assessmentType: { organisationId, assessmentType: type } },
        create: { organisationId, assessmentType: type, wording: trimmed as never, updatedBy: { id: user.id, name: user.name } },
        update: { wording: trimmed as never, updatedBy: { id: user.id, name: user.name } },
      });
    }
    await this.auditLog.record(user, { action: 'care.assessment_wording.changed', entityType: ENTITY, entityId: type, metadata: { type, customised: !!trimmed } });
    return this.list(user);
  }

  async reset(user: RequestUser, typeText: string): Promise<AssessmentWordingView[]> {
    const type = this.requireType(typeText);
    await this.prisma.careAssessmentWording.deleteMany({ where: { organisationId: user.organisationId as string, assessmentType: type } });
    await this.auditLog.record(user, { action: 'care.assessment_wording.reset', entityType: ENTITY, entityId: type, metadata: { type } });
    return this.list(user);
  }

  private requireType(text: string): AssessmentType {
    if (!(ASSESSMENT_TYPES as readonly string[]).includes(text)) throw new NotFoundException('That assessment was not found.');
    return text as AssessmentType;
  }

  private view(type: AssessmentType, wording: AssessmentWording | undefined): AssessmentWordingView {
    const base = ASSESSMENT_DEFINITIONS[type];
    const current = applyAssessmentWording(base, wording);
    return {
      type,
      label: base.label,
      freeForm: base.freeForm,
      description: current.description,
      defaultDescription: base.description,
      isCustomised: !!wording,
      questions: current.questions.map((question, index) => ({
        id: question.id,
        label: question.label,
        defaultLabel: base.questions[index].label,
        options: question.options.map((option, position) => ({ label: option.label, defaultLabel: base.questions[index].options[position].label, points: option.points })),
      })),
    };
  }
}
