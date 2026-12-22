/** Jest: ts-jest over the root tsconfig (CommonJS override for the CJS test runtime). */
module.exports = {
  preset: 'ts-jest',
  testEnvironment: 'jsdom',
  setupFiles: ['<rootDir>/jest.setup.js'],
  roots: ['<rootDir>/src'],
  transform: {
    '^.+\\.(ts|tsx)$': [
      'ts-jest',
      {
        tsconfig: {
          module: 'commonjs',
          moduleResolution: 'node10',
          jsx: 'react-jsx',
        },
      },
    ],
  },
  collectCoverageFrom: [
    'src/**/*.{ts,tsx}',
    // Native mirror runs only on the RN runtime; this pass validates native via
    // consumers (no native runner in CI). Web platform file is covered via the
    // web mirror suites.
    '!src/native/**',
    '!src/platform.native.tsx',
  ],
  coverageThreshold: {
    global: {
      branches: 85,
      functions: 85,
      lines: 85,
      statements: 85,
    },
    './src/core/markdown.ts': {
      branches: 95,
      lines: 95,
    },
  },
};
