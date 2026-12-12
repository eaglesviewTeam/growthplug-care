import { stageState } from './care-journey.helpers';
import type { ResidentFormState } from './care-journey.types';

const form = (over: Partial<ResidentFormState>): ResidentFormState => ({ key: 'a', name: 'A', categoryName: 'C', stage: 'ASSESSMENT', stages: ['ASSESSMENT'], applicability: 'EVERY_RESIDENT', applies: true, approved: null, latest: null, ...over });
const ref = (status: 'PENDING' | 'APPROVED') => ({ id: '1', status, submittedAt: '', submittedById: null, submittedByName: '' });

describe('care journey stages', () => {
  it('ignores forms that do not apply to the resident', () => {
    expect(stageState([form({ applies: false })])).toBe('NOT_NEEDED');
    expect(stageState([form({ applies: false }), form({ approved: ref('APPROVED'), latest: ref('APPROVED') })])).toBe('DONE');
  });

  it('waits while a change is unapproved, even over approved answers', () => {
    expect(stageState([form({ approved: ref('APPROVED'), latest: ref('PENDING') })])).toBe('WAITING');
    expect(stageState([form({}), form({ approved: ref('APPROVED'), latest: ref('APPROVED') })])).toBe('IN_PROGRESS');
    expect(stageState([form({})])).toBe('NOT_STARTED');
  });
});
