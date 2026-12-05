import { ApiClient } from './support/api-client';
import { closeDatabase, database, homeId, isoDate, signIn } from './support/fixtures';
import { createTestApp, type TestApp } from './support/test-app';

/** Processes 4, 5 and 6: audit creation, execution and approval; findings; corrective actions assigned and verified. */
describe('audits, findings and corrective actions', () => {
  let testApp: TestApp;
  let compliance: ApiClient;
  let auditor: ApiClient;
  let oakfield: ApiClient;
  let staff: ApiClient;
  let oak: string;
  let auditorId: string;
  let templateId: string;
  let auditId: string;
  let questions: Array<{ id: string; text: string }> = [];

  beforeAll(async () => {
    testApp = await createTestApp();
    compliance = await signIn(testApp.baseUrl, 'complianceManager');
    auditor = await signIn(testApp.baseUrl, 'auditor');
    oakfield = await signIn(testApp.baseUrl, 'oakfieldManager');
    staff = await signIn(testApp.baseUrl, 'staff');
    oak = await homeId('OAK');
    auditorId = (await database().user.findFirstOrThrow({ where: { email: 'ade.bello@careplusparadise.test' } })).id;
  });
  afterAll(async () => {
    await testApp.close();
    await closeDatabase();
  });

  describe('templates', () => {
    it('lets a compliance manager build and publish a template; staff cannot', async () => {
      const body = {
        name: `E2E hygiene audit ${Date.now()}`,
        passMark: 80,
        sections: [
          {
            title: 'Hygiene',
            questions: [
              { text: 'Is hand gel available at every entrance?', answerType: 'YES_NO', weight: 2, isCritical: true, commentRequiredOnFail: false },
              { text: 'Are cleaning schedules signed this week?', answerType: 'YES_NO', weight: 1, commentRequiredOnFail: false },
              { text: 'Auditor notes', answerType: 'TEXT', weight: 0, required: false },
            ],
          },
        ],
      };
      expect((await staff.post('/audits/templates', body)).status).toBe(403);
      const created = await compliance.post('/audits/templates', body);
      expect(created.status).toBe(201);
      templateId = created.body.id;
      const published = await compliance.post(`/audits/templates/${templateId}/publish`);
      expect(published.status).toBe(200);
      expect(published.body.status).toBe('PUBLISHED');
      // A published template is fixed: changes need a new version.
      expect((await compliance.put(`/audits/templates/${templateId}`, body)).status).toBeGreaterThanOrEqual(400);
    });
  });

  describe('scheduling and carrying out', () => {
    it('schedules an audit and lets only the auditor conduct it', async () => {
      const scheduled = await compliance.post('/audits', { templateId, careHomeIds: [oak], auditorId, scheduledDate: isoDate(-1), dueDate: isoDate(7), title: 'E2E hygiene audit' });
      expect(scheduled.status).toBe(201);
      auditId = scheduled.body[0].id;
      const detail = await auditor.get(`/audits/${auditId}`);
      expect(detail.status).toBe(200);
      expect(detail.body.permissions.canConduct).toBe(true);
      questions = detail.body.sections.flatMap((section: { questions: Array<{ id: string; text: string }> }) => section.questions);
      expect(questions).toHaveLength(3);
      // A manager with audit:edit may also conduct (by design); someone with no audit rights may not.
      expect((await staff.put(`/audits/${auditId}/answers`, { answers: [] })).status).toBe(403);
    });

    it('refuses an answer that is not one of the options', async () => {
      const result = await auditor.put(`/audits/${auditId}/answers`, { answers: [{ questionId: questions[0].id, value: 'MAYBE' }] });
      expect(result.status).toBe(400);
    });

    it('saves a draft and keeps it', async () => {
      const saved = await auditor.put(`/audits/${auditId}/answers`, { answers: [{ questionId: questions[0].id, value: 'NO', comment: 'Empty dispenser at the front door.' }] });
      expect(saved.status).toBe(200);
      const reread = await auditor.get(`/audits/${auditId}`);
      expect(reread.body.status).toBe('IN_PROGRESS');
      expect(reread.body.answers.find((answer: { questionId: string }) => answer.questionId === questions[0].id).value).toBe('NO');
    });

    it('will not submit with required questions unanswered', async () => {
      const result = await auditor.post(`/audits/${auditId}/submit`, { answers: [] });
      expect(result.status).toBe(400);
    });

    it('scores a submitted audit, fails it on the critical question and raises findings', async () => {
      const submitted = await auditor.post(`/audits/${auditId}/submit`, {
        answers: [
          { questionId: questions[0].id, value: 'NO', comment: 'Empty dispenser at the front door.' },
          { questionId: questions[1].id, value: 'YES' },
          { questionId: questions[2].id, value: 'Walk-round completed 09:30.' },
        ],
      });
      expect(submitted.status).toBe(200);
      expect(submitted.body.status).toBe('SUBMITTED');
      expect(submitted.body.result).toBe('FAIL');
      expect(submitted.body.criticalFailures).toBe(1);
      expect(submitted.body.findings).toHaveLength(1);
      // Answers are fixed once submitted.
      expect((await auditor.put(`/audits/${auditId}/answers`, { answers: [{ questionId: questions[1].id, value: 'NO' }] })).status).toBeGreaterThanOrEqual(400);
    });
  });

  describe('approval, findings and the report', () => {
    it('stops the auditor approving their own audit', async () => {
      expect((await auditor.post(`/audits/${auditId}/approve`, {})).status).toBe(403);
    });

    it('lets a manager return it with a reason, then approve the resubmission', async () => {
      const returned = await compliance.post(`/audits/${auditId}/return`, { comments: 'Add the date of the walk-round.' });
      expect(returned.status).toBe(200);
      expect(returned.body.status).toBe('RETURNED');
      const resubmitted = await auditor.post(`/audits/${auditId}/submit`, {
        answers: [
          { questionId: questions[0].id, value: 'NO', comment: 'Empty dispenser at the front door.' },
          { questionId: questions[1].id, value: 'YES' },
          { questionId: questions[2].id, value: 'Walk-round completed 09:30 on the day.' },
        ],
      });
      expect(resubmitted.body.status).toBe('SUBMITTED');
      const approved = await compliance.post(`/audits/${auditId}/approve`, { comments: 'Thank you.' });
      expect(approved.status).toBe(200);
      expect(approved.body.status).toBe('APPROVED');
    });

    it('raises one corrective action per finding when the audit is approved', async () => {
      const detail = await compliance.get(`/audits/${auditId}`);
      expect(detail.body.findings[0].actions.length).toBe(1);
      const again = await compliance.get('/actions', { sourceType: 'AUDIT_FINDING', careHomeId: oak, limit: 100 });
      const findingId = detail.body.findings[0].id;
      expect(again.body.data.filter((action: { sourceId: string }) => action.sourceId === findingId)).toHaveLength(1);
    });

    it('produces a PDF report', async () => {
      const response = await fetch(`${testApp.baseUrl}/audits/${auditId}/report`, { headers: { authorization: `Bearer ${compliance.token}` } });
      expect(response.status).toBe(200);
      expect(response.headers.get('content-type')).toContain('application/pdf');
      expect(Buffer.from(await response.arrayBuffer()).subarray(0, 4).toString()).toBe('%PDF');
    });
  });

  describe('corrective action lifecycle', () => {
    let actionId: string;
    let owner: ApiClient;
    let ownerId: string;

    beforeAll(async () => {
      owner = staff;
      ownerId = (await database().user.findFirstOrThrow({ where: { email: 'priya.nair@careplusparadise.test' } })).id;
      const findings = await compliance.get('/actions', { sourceType: 'AUDIT_FINDING', careHomeId: oak, limit: 100 });
      actionId = findings.body.data.find((action: { sourceId: string; title: string }) => action.title.includes('hand gel'))?.id ?? findings.body.data[0].id;
    });

    it('starts open and unassigned, and a manager assigns it', async () => {
      const action = await compliance.get(`/actions/${actionId}`);
      expect(action.body.status).toBe('OPEN');
      const assigned = await oakfield.post(`/actions/${actionId}/assign`, { ownerId, dueDate: isoDate(14) });
      expect(assigned.status).toBe(200);
      expect(assigned.body.status).toBe('ASSIGNED');
      const tasks = await owner.get('/tasks', { limit: 50 });
      expect(JSON.stringify(tasks.body)).toContain('Action:');
    });

    it('lets the owner record progress and submit, but not verify', async () => {
      expect((await owner.post(`/actions/${actionId}/progress`, { note: 'Dispensers refilled and a daily check added.', progress: 60 })).status).toBe(200);
      expect((await owner.post(`/actions/${actionId}/submit`, { notes: 'Dispensers refilled; daily check signed.' })).status).toBe(200);
      expect((await owner.post(`/actions/${actionId}/verify`, {})).status).toBe(403);
    });

    it('sends work back when it is not good enough, then verifies and closes it', async () => {
      const rejected = await oakfield.post(`/actions/${actionId}/reject`, { comments: 'Add a photo of the dispensers.' });
      expect(rejected.status).toBe(200);
      expect(rejected.body.status).toBe('REJECTED');
      expect((await owner.post(`/actions/${actionId}/submit`, { notes: 'Photo attached to the daily check.' })).status).toBe(200);
      const verified = await oakfield.post(`/actions/${actionId}/verify`, { comments: 'Checked on site.' });
      expect(verified.status).toBe(200);
      expect(verified.body.status).toBe('VERIFIED');
      const closed = await oakfield.post(`/actions/${actionId}/close`, { comments: 'Done.' });
      expect(closed.status).toBe(200);
      expect(closed.body.status).toBe('CLOSED');
    });

    it('keeps a closed action closed unless it is reopened with a reason', async () => {
      expect((await owner.post(`/actions/${actionId}/progress`, { note: 'More work' })).status).toBeGreaterThanOrEqual(400);
      const reopened = await oakfield.post(`/actions/${actionId}/reopen`, { reason: 'The dispenser at the back door is empty again.' });
      expect(reopened.status).toBe(200);
      expect(reopened.body.status).toBe('REOPENED');
    });

    it('does not show Oakfield actions to Willow Court', async () => {
      const willow = await signIn(testApp.baseUrl, 'willowManager');
      expect((await willow.get(`/actions/${actionId}`)).status).toBe(404);
    });
  });
});
