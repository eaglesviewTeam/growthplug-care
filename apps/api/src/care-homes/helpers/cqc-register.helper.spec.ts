import { publicReportsUrl, timelineFromLocation } from './cqc-register.helper';

describe('timelineFromLocation', () => {
  it('lists reports newest first and reads the overall rating', () => {
    const { reports, overallRating } = timelineFromLocation({
      currentRatings: { overall: { rating: ' Good ' } },
      reports: [
        { linkId: 'a', reportDate: '2021-10-30', reportType: 'Location' },
        { linkId: 'b', reportDate: '2023-05-06', firstVisitDate: '2023-04-12T00:00:00Z' },
      ],
    }, '1-115730648');
    expect(reports.map((entry) => entry.id)).toEqual(['b', 'a']);
    expect(reports[0].firstVisitDate).toBe('2023-04-12');
    expect(overallRating).toBe('Good');
  });

  it('drops entries with no id and ignores bad dates', () => {
    const { reports } = timelineFromLocation({ reports: [{ reportDate: '2023-01-01' }, { reportLinkId: 'x', reportDate: 'not a date' }] }, '1-1');
    expect(reports).toHaveLength(1);
    expect(reports[0].reportDate).toBeNull();
  });

  it('copes with a register record that has no reports or rating', () => {
    expect(timelineFromLocation({}, '1-1')).toEqual({ reports: [], overallRating: null });
  });
});

describe('publicReportsUrl', () => {
  it('builds the care home page address', () => {
    expect(publicReportsUrl('1-115730648')).toBe('https://www.cqc.org.uk/location/1-115730648/reports');
  });
});
