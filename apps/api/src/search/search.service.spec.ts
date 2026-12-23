import type { RequestUser } from '@growthplug-care/shared-types';
import { SearchService } from './search.service';

const page = (rows: unknown[]) => Promise.resolve({ data: rows });
const userWith = (organisation: string[], homes: Record<string, string[]> = {}): RequestUser => ({ id: 'u1', accountType: 'user', organisationId: 'o1', name: 'Test', email: 't@example.com', access: { organisation, homes, allHomeIds: Object.keys(homes) } as never });

function build(overrides: Partial<Record<'documents' | 'actions' | 'residents', jest.Mock>> = {}) {
  const documents = { list: overrides.documents ?? jest.fn(() => page([{ id: 'd1', title: 'Hand hygiene', reference: 'DOC-1', categoryName: 'Infection control' }])) };
  const actions = { list: overrides.actions ?? jest.fn(() => page([])) };
  const residents = { list: overrides.residents ?? jest.fn(() => page([{ id: 'r1', displayName: 'A Resident', reference: 'RES-1', careHomeName: 'Oak' }])) };
  const none = { list: jest.fn(() => page([])) };
  const service = new SearchService(documents as never, actions as never, none as never, none as never, none as never, none as never, residents as never, none as never);
  return { service, documents, actions, residents };
}

describe('SearchService', () => {
  it('asks only the kinds the person holds permission for', async () => {
    const { service, documents, residents } = build();
    const result = await service.search(userWith(['document:view']), 'hand');
    expect(documents.list).toHaveBeenCalledTimes(1);
    expect(residents.list).not.toHaveBeenCalled();
    expect(result.groups).toEqual([{ group: 'DOCUMENT', hits: [{ id: 'd1', title: 'Hand hygiene', subtitle: 'DOC-1 · Infection control', href: '/documents/detail/?id=d1' }] }]);
  });

  it('counts a permission held in one home as enough, and a person with none gets nothing', async () => {
    const { service, residents } = build();
    expect((await service.search(userWith([], { h1: ['resident:view'] }), 'res')).groups.map((group) => group.group)).toEqual(['RESIDENT']);
    expect(residents.list).toHaveBeenCalledTimes(1);
    expect((await userWithNothing(service)).groups).toEqual([]);
  });

  it('passes the search words and a small limit to the list the page itself uses', async () => {
    const { service, documents } = build();
    await service.search(userWith(['document:view']), 'fire');
    expect(documents.list).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ search: 'fire', limit: 5 }));
  });

  it('keeps going when one kind fails, and leaves out kinds with no match', async () => {
    const { service } = build({ documents: jest.fn(() => Promise.reject(new Error('database down'))) });
    const result = await service.search(userWith(['document:view', 'resident:view', 'correctiveAction:view']), 'x');
    expect(result.groups.map((group) => group.group)).toEqual(['RESIDENT']);
  });
});

const userWithNothing = (service: SearchService) => service.search(userWith([]), 'anything');
