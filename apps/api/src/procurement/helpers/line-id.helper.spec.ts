import { orderedLineId } from './line-id.helper';

describe('orderedLineId', () => {
  it('is a valid uuid and sorts by position', () => {
    const ids = [0, 1, 2, 9, 10, 40].map(orderedLineId);
    ids.forEach((id) => expect(id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/));
    expect([...ids].sort()).toEqual(ids);
  });

  it('keeps ids unique even at the same position', () => expect(orderedLineId(3)).not.toBe(orderedLineId(3)));
});
