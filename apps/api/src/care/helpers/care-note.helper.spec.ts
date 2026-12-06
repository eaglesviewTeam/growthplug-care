import { introducesFigures, maskNote, unmaskNote } from './care-note.helper';

describe('care note helper', () => {
  const names = { firstName: 'Ann', lastName: "O'Neill", preferredName: 'Annie' };

  it('masks whole names and NHS numbers, and puts them back', () => {
    const masked = maskNote("annie ate well. Ann O'Neill nhs 943 476 5919. Announced lunch.", names);
    expect(masked.text).toBe('[PREFERRED_NAME] ate well. [FIRST_NAME] [LAST_NAME] nhs [NUMBER_1]. Announced lunch.');
    expect(unmaskNote(masked.text, masked.replacements)).toBe("Annie ate well. Ann O'Neill nhs 943 476 5919. Announced lunch.");
  });

  it('leaves text alone when there is no name to mask', () => {
    expect(maskNote('Slept well', {}).text).toBe('Slept well');
  });

  it('spots figures the carer did not write', () => {
    expect(introducesFigures('had 200ml tea at 9', 'Had 200ml of tea at 9.')).toBe(false);
    expect(introducesFigures('had 200ml tea', 'Had 250ml of tea.')).toBe(true);
  });
});
