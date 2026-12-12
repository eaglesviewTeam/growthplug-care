import { BadRequestException, NotFoundException } from '@nestjs/common';
import type { RequestUser } from '@growthplug-care/shared-types';
import { CareAssessmentWordingService } from './care-assessment-wording.service';

const user = { id: 'u', name: 'Manager', organisationId: 'org' } as unknown as RequestUser;

function build(stored: Record<string, unknown> | null = null) {
  const prisma = {
    careAssessmentWording: {
      findMany: jest.fn().mockResolvedValue(stored ? [{ assessmentType: 'FALLS', wording: stored }] : []),
      findUnique: jest.fn().mockResolvedValue(stored ? { wording: stored } : null),
      upsert: jest.fn(),
      deleteMany: jest.fn(),
    },
  };
  const audit = { record: jest.fn() };
  return { service: new CareAssessmentWordingService(prisma as never, audit as never), prisma, audit };
}

describe('assessment wording', () => {
  it('lays the home’s words over the tool and leaves the points alone', async () => {
    const { service } = build({ questions: { history: { label: 'Falls in the past year' } } });
    const falls = (await service.definitions('org')).find((tool) => tool.type === 'FALLS');
    expect(falls?.questions[0].label).toBe('Falls in the past year');
    expect(falls?.questions[0].options.map((option) => option.points)).toEqual([0, 2, 4]);
  });

  it('saves wording and audits it', async () => {
    const { service, prisma, audit } = build();
    await service.save(user, 'FALLS', { questions: { history: { label: 'Falls in the past year' } } });
    expect(prisma.careAssessmentWording.upsert).toHaveBeenCalledWith(expect.objectContaining({ create: expect.objectContaining({ wording: { questions: { history: { label: 'Falls in the past year' } } } }) }));
    expect(audit.record).toHaveBeenCalledWith(user, expect.objectContaining({ action: 'care.assessment_wording.changed' }));
  });

  it('removes the saved wording when it matches the built-in words again', async () => {
    const { service, prisma } = build();
    await service.save(user, 'FALLS', { questions: { history: { label: 'Falls in the last 12 months' } } });
    expect(prisma.careAssessmentWording.deleteMany).toHaveBeenCalled();
    expect(prisma.careAssessmentWording.upsert).not.toHaveBeenCalled();
  });

  it('refuses wording that changes how many answers there are', async () => {
    const { service, prisma } = build();
    await expect(service.save(user, 'FALLS', { questions: { history: { options: ['Never', 'Once'] } } })).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.careAssessmentWording.upsert).not.toHaveBeenCalled();
  });

  it('refuses an unknown assessment, and lists only tools with questions', async () => {
    const { service } = build();
    await expect(service.save(user, 'NOPE', {})).rejects.toBeInstanceOf(NotFoundException);
    expect((await service.list(user)).every((tool) => !tool.freeForm)).toBe(true);
  });

  it('marks a customised tool and shows the built-in words beside it', async () => {
    const { service } = build({ questions: { history: { label: 'Falls in the past year' } } });
    const falls = (await service.list(user)).find((tool) => tool.type === 'FALLS');
    expect(falls).toMatchObject({ isCustomised: true });
    expect(falls?.questions[0]).toMatchObject({ label: 'Falls in the past year', defaultLabel: 'Falls in the last 12 months' });
  });

  it('resets to the built-in words', async () => {
    const { service, prisma, audit } = build();
    await service.reset(user, 'FALLS');
    expect(prisma.careAssessmentWording.deleteMany).toHaveBeenCalledWith({ where: { organisationId: 'org', assessmentType: 'FALLS' } });
    expect(audit.record).toHaveBeenCalledWith(user, expect.objectContaining({ action: 'care.assessment_wording.reset' }));
  });
});
