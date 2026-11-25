import { nextIncidentStatus, transitionProblems } from './incident-workflow.helper';

describe('nextIncidentStatus', () => {
  it('follows the workflow order', () => {
    expect(nextIncidentStatus('START_TRIAGE', 'REPORTED')).toBe('TRIAGE');
    expect(nextIncidentStatus('COMPLETE_TRIAGE', 'TRIAGE')).toBe('INVESTIGATION');
    expect(nextIncidentStatus('COMPLETE_TRIAGE', 'REPORTED')).toBe('INVESTIGATION');
    expect(nextIncidentStatus('SUBMIT_INVESTIGATION', 'INVESTIGATION')).toBe('REVIEW');
    expect(nextIncidentStatus('APPROVE_REVIEW', 'REVIEW')).toBe('ACTION_MANAGEMENT');
    expect(nextIncidentStatus('RETURN_REVIEW', 'REVIEW')).toBe('INVESTIGATION');
    expect(nextIncidentStatus('CLOSE', 'ACTION_MANAGEMENT')).toBe('CLOSED');
  });

  it('refuses to skip or repeat a step', () => {
    expect(nextIncidentStatus('CLOSE', 'REVIEW')).toBeNull();
    expect(nextIncidentStatus('SUBMIT_INVESTIGATION', 'REPORTED')).toBeNull();
    expect(nextIncidentStatus('START_TRIAGE', 'INVESTIGATION')).toBeNull();
    expect(nextIncidentStatus('APPROVE_REVIEW', 'CLOSED')).toBeNull();
  });
});

describe('transitionProblems', () => {
  const base = { actorId: 'manager', investigatorId: 'investigator' };

  it('needs severity and a capable investigator to finish triage', () => {
    expect(transitionProblems('COMPLETE_TRIAGE', { ...base, investigatorId: null })).toHaveLength(2);
    expect(transitionProblems('COMPLETE_TRIAGE', { ...base, severityConfirmed: true, investigatorCanEdit: false })).toEqual(['That person is not able to investigate incidents in this care home.']);
    expect(transitionProblems('COMPLETE_TRIAGE', { ...base, severityConfirmed: true, investigatorCanEdit: true })).toEqual([]);
  });

  it('needs findings and a root cause to submit the investigation', () => {
    expect(transitionProblems('SUBMIT_INVESTIGATION', { ...base, findings: ' ', rootCause: '' })).toHaveLength(2);
    expect(transitionProblems('SUBMIT_INVESTIGATION', { ...base, findings: 'Found', rootCause: 'Wet floor' })).toEqual([]);
  });

  it('keeps the investigator from reviewing their own work', () => {
    expect(transitionProblems('APPROVE_REVIEW', { ...base, actorId: 'investigator' })).toHaveLength(1);
    expect(transitionProblems('APPROVE_REVIEW', base)).toEqual([]);
  });

  it('needs a reason to send the investigation back', () => {
    expect(transitionProblems('RETURN_REVIEW', base)).toHaveLength(1);
    expect(transitionProblems('RETURN_REVIEW', { ...base, comments: 'Interview the night staff' })).toEqual([]);
  });

  it('closes only with a comment and every action settled', () => {
    expect(transitionProblems('CLOSE', { ...base, comments: 'Done', unsettledActionCount: 2 })).toEqual(['2 corrective actions are still open.']);
    expect(transitionProblems('CLOSE', { ...base, unsettledActionCount: 1 })).toHaveLength(2);
    expect(transitionProblems('CLOSE', { ...base, comments: 'All put right', unsettledActionCount: 0 })).toEqual([]);
  });
});
