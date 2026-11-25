import { checkEditableFields, checkReferral, checkTransition, transitionPermission, type TransitionState } from './safeguarding-workflow.helper';

const state = (overrides: Partial<TransitionState> = {}): TransitionState => ({ status: 'ASSESSMENT', leadId: 'lead-1', referralStatus: 'NOT_REQUIRED', outcome: null, ...overrides });

describe('safeguarding transitions', () => {
  it('follows the process in order', () => {
    expect(checkTransition(state({ status: 'RAISED' }), { target: 'ASSESSMENT' })).toBeNull();
    expect(checkTransition(state({ status: 'ASSESSMENT' }), { target: 'INVESTIGATION' })).toBeNull();
    expect(checkTransition(state({ status: 'INVESTIGATION' }), { target: 'FOLLOW_UP' })).toBeNull();
  });

  it('refuses to skip steps or go backwards', () => {
    expect(checkTransition(state({ status: 'RAISED' }), { target: 'FOLLOW_UP' })).toMatch(/cannot move/);
    expect(checkTransition(state({ status: 'INVESTIGATION' }), { target: 'ASSESSMENT' })).toMatch(/cannot move/);
    expect(checkTransition(state({ status: 'RAISED' }), { target: 'CLOSED' })).toMatch(/cannot move/);
  });

  it('needs a lead before the assessment starts', () => {
    expect(checkTransition(state({ status: 'RAISED', leadId: null }), { target: 'ASSESSMENT' })).toMatch(/lead/);
  });

  it('needs an outcome and closing comments to close', () => {
    expect(checkTransition(state({ status: 'FOLLOW_UP' }), { target: 'CLOSED', comments: 'Done' })).toMatch(/outcome/);
    expect(checkTransition(state({ status: 'FOLLOW_UP', outcome: 'Safe' }), { target: 'CLOSED' })).toMatch(/closing comments/);
    expect(checkTransition(state({ status: 'FOLLOW_UP' }), { target: 'CLOSED', comments: 'Done', outcome: 'Safe' })).toBeNull();
  });

  it('cannot close while a referral is pending', () => {
    expect(checkTransition(state({ status: 'FOLLOW_UP', referralStatus: 'PENDING', outcome: 'Safe' }), { target: 'CLOSED', comments: 'Done' })).toMatch(/pending/);
  });

  it('reopens a closed case only with a reason, and only to follow-up', () => {
    expect(checkTransition(state({ status: 'CLOSED' }), { target: 'FOLLOW_UP' })).toMatch(/reopened/);
    expect(checkTransition(state({ status: 'CLOSED' }), { target: 'FOLLOW_UP', comments: 'New information' })).toBeNull();
    expect(checkTransition(state({ status: 'CLOSED' }), { target: 'ASSESSMENT', comments: 'x' })).toMatch(/cannot move/);
  });

  it('asks for the close permission only to close or reopen', () => {
    expect(transitionPermission('FOLLOW_UP', 'CLOSED')).toBe('safeguarding:close');
    expect(transitionPermission('CLOSED', 'FOLLOW_UP')).toBe('safeguarding:close');
    expect(transitionPermission('ASSESSMENT', 'INVESTIGATION')).toBe('safeguarding:edit');
  });
});

describe('safeguarding referrals', () => {
  it('needs an agency and date once the referral is made', () => {
    expect(checkReferral('PENDING', { status: 'REFERRED', agency: '', referralDate: '2026-11-01' })).toMatch(/agency/);
    expect(checkReferral('PENDING', { status: 'REFERRED', agency: 'Local authority' })).toMatch(/when/);
    expect(checkReferral('PENDING', { status: 'REFERRED', agency: 'Local authority', referralDate: '2026-11-01' })).toBeNull();
  });

  it('needs a note to say a pending referral is not required', () => {
    expect(checkReferral('PENDING', { status: 'NOT_REQUIRED' })).toMatch(/Explain/);
    expect(checkReferral('PENDING', { status: 'NOT_REQUIRED', notes: 'Reviewed with the local authority' })).toBeNull();
  });

  it('cannot undo a referral that was made', () => {
    expect(checkReferral('REFERRED', { status: 'PENDING' })).toMatch(/cannot be undone/);
  });
});

describe('safeguarding editable stages', () => {
  it('locks a closed case', () => {
    expect(checkEditableFields('CLOSED', { riskAssessment: 'x' })).toMatch(/closed/);
  });

  it('keeps each section to its stage', () => {
    expect(checkEditableFields('RAISED', { riskAssessment: 'x' })).not.toBeNull();
    expect(checkEditableFields('ASSESSMENT', { riskAssessment: 'x' })).toBeNull();
    expect(checkEditableFields('ASSESSMENT', { investigationNotes: 'x' })).not.toBeNull();
    expect(checkEditableFields('INVESTIGATION', { investigationNotes: 'x', reviewDate: '2026-12-01' })).toBeNull();
    expect(checkEditableFields('ASSESSMENT', {})).toBeNull();
  });
});
