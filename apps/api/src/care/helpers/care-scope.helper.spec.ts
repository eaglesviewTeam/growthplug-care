import { restrictedHomeIds } from './care-scope.helper';

describe('carer scope', () => {
  it('restricts only homes where the person records care without managing it', () => {
    const access = { organisation: [], allHomeIds: [], homes: { carer: ['clinical:view', 'clinical:create'], manager: ['clinical:create', 'clinical:edit'], viewer: ['clinical:view'] } };
    expect(restrictedHomeIds(access as never)).toEqual(['carer']);
  });
});
