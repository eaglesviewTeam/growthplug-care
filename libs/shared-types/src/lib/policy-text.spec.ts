import { formatPolicyText } from './policy-text';

describe('formatPolicyText', () => {
  it('joins lines wrapped by a PDF into one paragraph', () => {
    const blocks = formatPolicyText('At our last inspection of the service we found people were not always protected from\navoidable harm because injuries had not been investigated and reported to the local\nsafeguarding authority as required.');
    expect(blocks).toEqual([{ kind: 'paragraph', text: 'At our last inspection of the service we found people were not always protected from avoidable harm because injuries had not been investigated and reported to the local safeguarding authority as required.' }]);
  });
  it('starts a new paragraph after a short line that ends a sentence', () => {
    const blocks = formatPolicyText('We found improvements had been made to the management of risks. Most assessments were\npersonalised.\nPeople received their medicines safely and appropriately. Improvements to recording\nprocesses meant that records now reflect this.');
    expect(blocks).toHaveLength(2);
  });
  it('finds headings and lists', () => {
    const blocks = formatPolicyText('HAND HYGIENE\nStaff must wash their hands before and after every contact with a resident, as the policy\nrequires at all times.\n• Wash for twenty seconds\n• Dry with a paper towel');
    expect(blocks[0]).toEqual({ kind: 'heading', text: 'HAND HYGIENE' });
    expect(blocks[1].kind).toBe('paragraph');
    expect(blocks[2]).toEqual({ kind: 'list', items: ['Wash for twenty seconds', 'Dry with a paper towel'] });
  });
  it('drops page numbers and a footer repeated on every page', () => {
    const footer = '17 St Joseph Convent Nursing Home Inspection report';
    const blocks = formatPolicyText(`First page words end here.\n${footer}\n\n12\n\nSecond page words end here.\n${footer}\n\nThird page words.\n${footer}`);
    expect(JSON.stringify(blocks)).not.toContain('Convent');
    expect(JSON.stringify(blocks)).not.toContain('"12"');
  });
  it('mends a word split by a hyphen at the end of a line', () => {
    expect(formatPolicyText('The unexplained inju-\nries must be reported.')).toEqual([{ kind: 'paragraph', text: 'The unexplained injuries must be reported.' }]);
  });
});
