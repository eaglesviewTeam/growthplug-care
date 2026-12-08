import { evidenceGroupFilter, evidenceGroupOf } from './evidence-group.helper';

describe('evidence groups', () => {
  it('files evidence by what it is attached to first', () => {
    expect(evidenceGroupOf({ linkedEntityType: 'Audit', recordType: null, links: [{ entityType: 'Kloe' }] })).toBe('AUDIT');
    expect(evidenceGroupOf({ linkedEntityType: null, recordType: 'Complaint', links: [] })).toBe('FEEDBACK');
  });

  it('falls back to links, then to other', () => {
    expect(evidenceGroupOf({ linkedEntityType: null, recordType: null, links: [{ entityType: 'QualityStatement' }] })).toBe('INSPECTION');
    expect(evidenceGroupOf({ linkedEntityType: 'Resident', recordType: null, links: [] })).toBe('OTHER');
  });

  it('builds a filter that excludes every named group for other', () => {
    expect(evidenceGroupFilter('OTHER')).toHaveProperty('NOT');
    expect(evidenceGroupFilter('AUDIT')).toHaveProperty('OR');
  });
});
