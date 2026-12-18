export default {
  displayName: 'api',
  preset: '../../jest.preset.js',
  testEnvironment: 'node',
  transform: {
    '^.+\\.[tj]s$': ['ts-jest', { tsconfig: '<rootDir>/tsconfig.spec.json' }],
  },
  moduleFileExtensions: ['ts', 'js', 'html'],
  // The AI SDK packages are ES-module-only, which Jest cannot load: tests use stand-ins.
  moduleNameMapper: { '^ai$': '<rootDir>/test/stubs/ai.stub.ts', '^@ai-sdk/google$': '<rootDir>/test/stubs/ai-sdk-google.stub.ts' },
  coverageDirectory: '../../coverage/apps/api',
};
