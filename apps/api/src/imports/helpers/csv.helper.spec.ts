import { csvCell, parseCsv, toCsv } from './csv.helper';

describe('parseCsv', () => {
  it('reads headings and rows', () => {
    expect(parseCsv('a,b\n1,2\n3,4')).toEqual({ headers: ['a', 'b'], rows: [['1', '2'], ['3', '4']] });
  });
  it('drops a byte-order mark', () => expect(parseCsv('﻿name,code\nOak,OAK').headers).toEqual(['name', 'code']));
  it('handles CRLF, CR and a missing final newline', () => {
    expect(parseCsv('a,b\r\n1,2\r\n3,4\r\n').rows).toHaveLength(2);
    expect(parseCsv('a,b\r1,2\r3,4').rows).toEqual([['1', '2'], ['3', '4']]);
  });
  it('keeps commas, doubled quotes and line breaks inside quotes', () => {
    const parsed = parseCsv('title,notes\n"Falls, hoists","He said ""stop""\nthen left"');
    expect(parsed.rows[0]).toEqual(['Falls, hoists', 'He said "stop"\nthen left']);
  });
  it('skips blank lines and trims cells', () => expect(parseCsv('a,b\n\n  1 , 2 \n,\n').rows).toEqual([['1', '2']]));
  it('keeps empty trailing cells', () => expect(parseCsv('a,b,c\n1,,').rows).toEqual([['1', '', '']]));
  it('returns nothing for empty input', () => expect(parseCsv('')).toEqual({ headers: [], rows: [] }));
});

describe('csv output', () => {
  it('quotes cells that need it', () => expect(csvCell('a,"b"')).toBe('"a,""b"""'));
  it('defuses formulas', () => {
    expect(csvCell('=HYPERLINK("x")')).toBe(`"'=HYPERLINK(""x"")"`);
    expect(csvCell('+1')).toBe("'+1");
    expect(csvCell('-5')).toBe("'-5");
  });
  it('writes rows with CRLF', () => expect(toCsv(['a', 'b'], [[1, 'x,y']])).toBe('a,b\r\n1,"x,y"\r\n'));
});
