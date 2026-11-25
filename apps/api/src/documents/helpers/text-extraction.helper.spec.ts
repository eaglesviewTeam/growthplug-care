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
