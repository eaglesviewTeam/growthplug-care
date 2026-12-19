import { extractText, tidyText } from './text-extraction.helper';

describe('extractText', () => {
  it('reads plain text and tidies whitespace', async () => {
    const text = await extractText(Buffer.from('Hand   washing\r\n\n\n\nmust be done.'), 'text/plain', 'policy.txt');
    expect(text).toBe('Hand washing\n\nmust be done.');
  });
  it('returns null for files it cannot read instead of failing', async () => {
    expect(await extractText(Buffer.from('not a pdf'), 'application/pdf', 'broken.pdf')).toBeNull();
    expect(await extractText(Buffer.from([1, 2, 3]), 'image/png', 'photo.png')).toBeNull();
  });
  it('cuts very long text', () => {
    expect(tidyText('a'.repeat(300_000)).length).toBe(200_000);
  });
});

describe('extractText for other file types', () => {
  it('reads CSV, Markdown and JSON as text', async () => {
    expect(await extractText(Buffer.from('a,b\n1,2'), 'text/csv', 'x.csv')).toContain('a,b');
    expect(await extractText(Buffer.from('# Title'), 'application/octet-stream', 'x.md')).toBe('# Title');
  });
  it('strips the tags from HTML and keeps the words', async () => {
    const text = await extractText(Buffer.from('<html><style>p{}</style><body><h1>Hand &amp; face</h1><p>Wash <b>well</b>.</p></body></html>'), 'text/html', 'x.html');
    expect(text).toContain('Hand & face');
    expect(text).toContain('Wash');
    expect(text).not.toContain('<');
    expect(text).not.toContain('p{}');
  });
  it('keeps the words of an RTF file', async () => {
    const text = await extractText(Buffer.from('{\\rtf1\\ansi{\\fonttbl{\\f0 Arial;}}\\f0\\fs24 Wash hands.\\par Dry them.}'), 'application/rtf', 'x.rtf');
    expect(text).toContain('Wash hands.');
    expect(text).toContain('Dry them.');
  });
  it('reads the slides of a PowerPoint file and the text cells of a spreadsheet', async () => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const JSZip = require('jszip');
    const deck = new JSZip();
    deck.file('ppt/slides/slide2.xml', '<a:p><a:t>Second slide</a:t></a:p>');
    deck.file('ppt/slides/slide1.xml', '<a:p><a:t>First slide</a:t></a:p>');
    const slides = await extractText(await deck.generateAsync({ type: 'nodebuffer' }), 'application/octet-stream', 'x.pptx');
    expect(slides?.indexOf('First slide')).toBeLessThan(slides?.indexOf('Second slide') as number);
    const sheet = new JSZip();
    sheet.file('xl/sharedStrings.xml', '<sst><si><t>Fire exits</t></si></sst>');
    expect(await extractText(await sheet.generateAsync({ type: 'nodebuffer' }), 'application/octet-stream', 'x.xlsx')).toContain('Fire exits');
  });
});
