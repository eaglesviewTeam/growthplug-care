import type { AuditDetail } from '@growthplug-care/shared-types';
import { renderAuditReport, sectionScores } from './audit-report.helper';

const question = (id: string, over: Record<string, unknown> = {}) => ({
  id, sectionId: 's', text: `Question ${id}`, guidance: null, answerType: 'YES_NO', required: true, weight: 1, isCritical: false,
  evidenceRequired: false, commentRequiredOnFail: true, triggersFinding: true, options: null, visibleWhen: null, ...over,
});

const detail = {
  id: 'a', reference: 'AUD-1', title: 'Kitchen audit', templateName: 'Kitchen', careHomeName: 'Oakfield', auditorName: 'Ade', status: 'APPROVED',
  score: 75, result: 'PASS', criticalFailures: 0, passMark: 70, scope: null, submittedAt: '2026-11-01T00:00:00Z', approvedAt: '2026-11-02T00:00:00Z', approvedByName: 'Kemi', decisionComments: 'Fine',
  scheduledDate: '2026-11-01T00:00:00Z',
  sections: [
    { id: 's1', title: 'Safety', questions: [question('a'), question('b', { answerType: 'RATING_SCALE', weight: 2 }), question('c', { answerType: 'TEXT', weight: 0, visibleWhen: { questionId: 'a', value: 'NO' } })] },
    { id: 's2', title: 'Notes', questions: [question('d', { answerType: 'TEXT', weight: 0 })] },
  ],
  answers: [
    { questionId: 'a', value: 'YES', score: 1, comment: null, evidenceIds: [] },
    { questionId: 'b', value: '3', score: 0.5, comment: 'Greasy', evidenceIds: ['f1'] },
    { questionId: 'd', value: 'All good', score: null, comment: null, evidenceIds: [] },
  ],
  findings: [{ id: 'f', reference: 'FND-1', questionId: 'b', title: 'Rate it', description: 'Greasy', severity: 'MEDIUM', careHomeId: 'h', auditId: 'a', createdAt: '2026-11-01T00:00:00Z', actions: [{ id: 'x', reference: 'ACT-1', status: 'OPEN' }] }],
} as unknown as AuditDetail;

describe('audit report', () => {
  it('scores each section from its visible, scored questions', () => {
    const [safety, notes] = sectionScores(detail);
    expect(safety.percentage).toBe(67); // (1 + 0.5 * 2) / 3
    expect(notes.percentage).toBeNull(); // nothing scored, so no percentage
  });

  it('renders a PDF document', async () => {
    const pdf = await renderAuditReport({ organisationName: 'CarePlus Paradise', detail, sectionScores: sectionScores(detail), fileNames: new Map([['f1', 'photo.jpg']]), generatedAt: new Date('2026-11-20T00:00:00Z') });
    expect(pdf.subarray(0, 5).toString()).toBe('%PDF-');
    expect(pdf.length).toBeGreaterThan(1500);
  });
});
