import { BadRequestException } from '@nestjs/common';
import { validateGuideBlocks } from './guide-blocks.helper';

describe('validateGuideBlocks', () => {
  it('keeps every known block and trims its text', () => {
    const blocks = validateGuideBlocks([
      { type: 'paragraph', text: '  Hello  ' },
      { type: 'steps', items: ['One', 'Two'] },
      { type: 'list', items: ['A'] },
      { type: 'callout', kind: 'tip', text: 'Careful' },
      { type: 'table', headings: ['A', 'B'], rows: [['1', '2']] },
    ]);
    expect(blocks[0]).toEqual({ type: 'paragraph', text: 'Hello' });
    expect(blocks).toHaveLength(5);
  });

  it('drops unexpected properties instead of storing them', () => {
    const [block] = validateGuideBlocks([{ type: 'paragraph', text: 'Hi', html: '<script>x</script>' }]);
    expect(block).toEqual({ type: 'paragraph', text: 'Hi' });
  });

  it.each([
    [[]],
    [[{ type: 'video', url: 'x' }]],
    [[{ type: 'paragraph', text: '   ' }]],
    [[{ type: 'callout', kind: 'danger', text: 'x' }]],
    [[{ type: 'steps', items: [] }]],
    [[{ type: 'table', headings: ['A', 'B'], rows: [['only one']] }]],
    [[null]],
  ])('refuses %j', (blocks) => {
    expect(() => validateGuideBlocks(blocks as unknown[])).toThrow(BadRequestException);
  });
});
