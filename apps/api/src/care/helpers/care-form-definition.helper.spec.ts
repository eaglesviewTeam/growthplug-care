import { effectiveForms, readDefinition } from './care-form-definition.helper';

describe('care form definitions', () => {
  it('lets a home copy replace the organisation form for that home only', () => {
    const forms = [{ key: 'a', careHomeId: null }, { key: 'a', careHomeId: 'home' }, { key: 'b', careHomeId: 'other' }];
    expect(effectiveForms(forms, 'home')).toEqual([{ key: 'a', careHomeId: 'home' }]);
    expect(effectiveForms(forms, 'third')).toEqual([{ key: 'a', careHomeId: null }]);
  });

  it('drops unknown fields and refuses unknown answer types', () => {
    const read = readDefinition({ sections: [{ id: 's', title: 'T', extra: 1, questions: [{ id: 'q', label: 'L', type: 'NUMBER', required: 'yes', options: ['x'] }] }] });
    expect(read).toEqual({ sections: [{ id: 's', title: 'T', questions: [{ id: 'q', label: 'L', type: 'NUMBER', required: false }] }] });
    expect(() => readDefinition({ sections: [{ questions: [{ type: 'FILE' }] }] })).toThrow();
  });
});
