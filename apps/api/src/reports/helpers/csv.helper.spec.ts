import { csvCell, toCsv } from './csv.helper';

describe('csvCell', () => {
  it('leaves plain text and numbers alone and blanks nulls', () => {
    expect(csvCell('Oakfield House')).toBe('Oakfield House');
    expect(csvCell(42)).toBe('42');
    expect(csvCell(null)).toBe('');
  });
  it('wraps fields with commas, quotes and line breaks, doubling quotes', () => {
    expect(csvCell('a, b')).toBe('"a, b"');
    expect(csvCell('say "hi"')).toBe('"say ""hi"""');
    expect(csvCell('line\nbreak')).toBe('"line\nbreak"');
  });
  it('stops spreadsheet formulas by prefixing a quote', () => {
    expect(csvCell('=SUM(A1:A9)')).toBe("'=SUM(A1:A9)");
    expect(csvCell('+44 7700')).toBe("'+44 7700");
    expect(csvCell('-1 and more')).toBe("'-1 and more");
    expect(csvCell('@user')).toBe("'@user");
    expect(csvCell('=1,2')).toBe(`"'=1,2"`);
  });
  it('does not touch real negative numbers', () => expect(csvCell(-3)).toBe('-3'));
});

describe('toCsv', () => {
  const columns = [{ key: 'a', label: 'Name', kind: 'text' as const }, { key: 'b', label: 'Score', kind: 'number' as const }];
  it('writes a header, rows, a byte order mark and an optional note', () => {
    const text = toCsv(columns, [{ a: 'x', b: 1 }, { a: '=bad', b: null }], 'Cut short');
    expect(text.startsWith('﻿')).toBe(true);
    expect(text).toBe('﻿Name,Score\r\nx,1\r\n\'=bad,\r\n\r\nCut short\r\n');
  });
});
