import { csvCell, toCsv } from './asset-csv.helper';

describe('csvCell', () => {
  it('leaves plain values alone and blanks nothing out', () => {
    expect(csvCell('Boiler')).toBe('Boiler');
    expect(csvCell(12.5)).toBe('12.5');
    expect(csvCell(null)).toBe('');
    expect(csvCell(undefined)).toBe('');
  });
  it('quotes commas, quotes and line breaks', () => {
    expect(csvCell('Room 4, first floor')).toBe('"Room 4, first floor"');
    expect(csvCell('The "good" hoist')).toBe('"The ""good"" hoist"');
    expect(csvCell('line one\nline two')).toBe('"line one\nline two"');
  });
  it('guards text that starts like a formula', () => {
    expect(csvCell('=SUM(A1:A9)')).toBe("'=SUM(A1:A9)");
    expect(csvCell('+44 7000')).toBe("'+44 7000");
    expect(csvCell('-cmd')).toBe("'-cmd");
    expect(csvCell('@user')).toBe("'@user");
  });
  it('does not touch negative numbers', () => expect(csvCell(-3)).toBe('-3'));
  it('writes dates as day only', () => expect(csvCell(new Date('2026-03-04T10:00:00Z'))).toBe('2026-03-04'));
});

describe('toCsv', () => {
  it('writes a header row and CRLF line endings', () => {
    expect(toCsv(['A', 'B'], [[1, 'x,y']])).toBe('A,B\r\n1,"x,y"\r\n');
  });
});
