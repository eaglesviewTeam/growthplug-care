export default {
  displayName: 'api-e2e',
  preset: '../../jest.preset.js',
  testEnvironment: 'node',
  rootDir: '.',
  testMatch: ['<rootDir>/test/e2e/**/*.e2e-spec.ts'],
  transform: { '^.+\\.ts$': ['ts-jest', { tsconfig: '<rootDir>/tsconfig.e2e.json', diagnostics: false }] },
  moduleFileExtensions: ['ts', 'js', 'html'],
  // The AI SDK packages are ES-module-only, which Jest cannot load: tests use stand-ins.
  moduleNameMapper: { '^ai$': '<rootDir>/test/stubs/ai.stub.ts', '^@ai-sdk/google$': '<rootDir>/test/stubs/ai-sdk-google.stub.ts' },
  setupFiles: ['<rootDir>/test/e2e/support/environment.ts'],
  // The files share one database and one order of events, so they run one after another.
  transformIgnorePatterns: ['/node_modules/', 'generated-client'],
  maxWorkers: 1,
  testTimeout: 60_000,
};
