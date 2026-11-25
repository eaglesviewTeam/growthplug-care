import { ApiClient } from './support/api-client';
import { closeDatabase, signIn } from './support/fixtures';
import { createTestApp, type TestApp } from './support/test-app';

describe('smoke: the application boots and people can sign in', () => {
  let testApp: TestApp;
  beforeAll(async () => {
    testApp = await createTestApp();
  });
  afterAll(async () => {
    await testApp.close();
    await closeDatabase();
  });

  it('answers the health check', async () => {
    const result = await new ApiClient(testApp.baseUrl).get('/health');
    expect(result.status).toBe(200);
  });
  it('refuses requests without a sign-in', async () => expect((await new ApiClient(testApp.baseUrl).get('/care-homes')).status).toBe(401));
  it('signs the administrator in and lists homes', async () => {
    const administrator = await signIn(testApp.baseUrl, 'administrator');
    const homes = await administrator.get('/care-homes');
    expect(homes.status).toBe(200);
    expect(homes.body.data.length).toBeGreaterThanOrEqual(3);
  });
});
