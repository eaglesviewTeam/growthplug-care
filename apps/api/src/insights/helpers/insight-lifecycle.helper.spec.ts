import { planUpsert, selectResolved, shouldNotify } from './insight-lifecycle.helper';

describe('planUpsert', () => {
  it('creates what is not stored yet', () => expect(planUpsert(null, 'HIGH')).toBe('CREATE'));
  it('refreshes open and actioned insights', () => {
    expect(planUpsert({ status: 'NEW', severity: 'HIGH' }, 'CRITICAL')).toBe('REFRESH');
    expect(planUpsert({ status: 'ACKNOWLEDGED', severity: 'HIGH' }, 'HIGH')).toBe('REFRESH');
    expect(planUpsert({ status: 'ACTIONED', severity: 'HIGH' }, 'HIGH')).toBe('REFRESH');
  });
  it('leaves a dismissed insight alone unless it worsens by a step', () => {
    expect(planUpsert({ status: 'DISMISSED', severity: 'HIGH' }, 'HIGH')).toBe('SKIP');
    expect(planUpsert({ status: 'DISMISSED', severity: 'HIGH' }, 'MEDIUM')).toBe('SKIP');
    expect(planUpsert({ status: 'DISMISSED', severity: 'HIGH' }, 'CRITICAL')).toBe('REOPEN');
  });
  it('reopens a resolved insight whose condition returns', () => expect(planUpsert({ status: 'RESOLVED', severity: 'LOW' }, 'LOW')).toBe('REOPEN'));
});

describe('selectResolved', () => {
  const stored = [
    { id: '1', kind: 'RISK_SIGNAL' as const, sourceKey: 'a', status: 'NEW' as const },
    { id: '2', kind: 'RISK_SIGNAL' as const, sourceKey: 'b', status: 'DISMISSED' as const },
    { id: '3', kind: 'PORTFOLIO' as const, sourceKey: 'c', status: 'NEW' as const },
    { id: '4', kind: 'RISK_SIGNAL' as const, sourceKey: 'd', status: 'ACTIONED' as const },
    { id: '5', kind: 'RISK_SIGNAL' as const, sourceKey: 'e', status: 'RESOLVED' as const },
  ];
  it('resolves live rows of the generated kinds that were not proposed again', () => {
    expect(selectResolved(stored, new Set(['a']), new Set(['RISK_SIGNAL']))).toEqual(['4']);
  });
  it('never touches dismissed rows, resolved rows or kinds that did not run', () => {
    const ids = selectResolved(stored, new Set(), new Set(['RISK_SIGNAL']));
    expect(ids).toEqual(['1', '4']);
  });
});

describe('shouldNotify', () => {
  it('notifies only for new or reopened critical insights', () => {
    expect(shouldNotify('CREATE', 'CRITICAL')).toBe(true);
    expect(shouldNotify('REOPEN', 'CRITICAL')).toBe(true);
    expect(shouldNotify('REFRESH', 'CRITICAL')).toBe(false);
    expect(shouldNotify('CREATE', 'HIGH')).toBe(false);
  });
});
