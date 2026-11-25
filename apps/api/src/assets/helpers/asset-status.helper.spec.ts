import { assetStatusError, endsAssetLife } from './asset-status.helper';

describe('assetStatusError', () => {
  it('allows moving between working states without a reason', () => {
    expect(assetStatusError('ACTIVE', 'IN_REPAIR', undefined)).toBeNull();
    expect(assetStatusError('IN_REPAIR', 'ACTIVE', undefined)).toBeNull();
  });
  it('needs a reason to retire or dispose', () => {
    expect(assetStatusError('ACTIVE', 'RETIRED', undefined)).toMatch(/reason/);
    expect(assetStatusError('ACTIVE', 'DISPOSED', ' ')).toMatch(/reason/);
    expect(assetStatusError('ACTIVE', 'RETIRED', 'Replaced by a new hoist')).toBeNull();
  });
  it('never brings a retired or disposed asset back', () => {
    expect(assetStatusError('RETIRED', 'ACTIVE', 'x')).toMatch(/Register a new asset/);
    expect(assetStatusError('DISPOSED', 'RETIRED', 'x')).toMatch(/Register a new asset/);
    expect(assetStatusError('RETIRED', 'DISPOSED', 'Sold at auction')).toBeNull();
  });
  it('rejects a change to the same status', () => expect(assetStatusError('ACTIVE', 'ACTIVE', undefined)).toMatch(/already/));
  it('knows which statuses end an asset’s life', () => {
    expect(endsAssetLife('RETIRED')).toBe(true);
    expect(endsAssetLife('OUT_OF_SERVICE')).toBe(false);
  });
});
