import eslint from '@eslint/js';
import reactHooks from 'eslint-plugin-react-hooks';
import globals from 'globals';
import tseslint from 'typescript-eslint';

const tsRootDir = import.meta.dirname;

/**
 * Import-boundary rules (P0: platform-neutral core, thin mirrors).
 * Applied only to non-test source; tests may import any layer directly.
 */
const coreBoundary = {
  files: ['src/core/**/*.ts'],
  ignores: ['src/core/**/*.test.ts'],
  rules: {
    'no-restricted-imports': [
      'error',
      {
        patterns: [
          {
            group: ['react', 'react-dom', 'react-native', 'react-native-web'],
            message: 'src/core must stay platform-neutral (no React, no native SDK).',
          },
          {
            group: ['../components/**', '../web/**', '../native/**'],
            message: 'src/core must not import upper layers.',
          },
        ],
      },
    ],
  },
};

const componentsBoundary = {
  files: ['src/components/**/*.ts?(x)'],
  ignores: ['src/components/**/*.test.*'],
  rules: {
    'no-restricted-imports': [
      'error',
      {
        patterns: [
          {
            group: ['../web/**', '../native/**'],
            message: 'Mirrors are leaves; src/components must not import them.',
          },
        ],
      },
    ],
  },
};

const webBoundary = {
  files: ['src/web/**/*.ts?(x)'],
  ignores: ['src/web/**/*.test.*'],
  rules: {
    'no-restricted-imports': [
      'error',
      {
        patterns: [
          {
            group: ['react-native', 'react-native-web'],
            message: 'src/web binds DOM primitives only.',
          },
          { group: ['../native/**'], message: 'Mirrors never import each other.' },
        ],
      },
    ],
  },
};

const nativeBoundary = {
  files: ['src/native/**/*.ts?(x)'],
  rules: {
    'no-restricted-imports': [
      'error',
      {
        patterns: [
          { group: ['react-dom'], message: 'src/native binds React Native primitives only.' },
          { group: ['../web/**'], message: 'Mirrors never import each other.' },
        ],
      },
    ],
  },
};

export default tseslint.config(
  { ignores: ['**/node_modules/**', '**/coverage/**', '**/dist/**'] },
  eslint.configs.recommended,
  ...tseslint.configs.recommended,
  // Type-aware rules only where a tsconfig covers the files.
  ...tseslint.configs.recommendedTypeChecked.map((config) => ({
    ...config,
    files: ['src/**/*.{ts,tsx}'],
  })),
  {
    files: ['src/**/*.{ts,tsx}'],
    languageOptions: {
      parserOptions: { projectService: true, tsconfigRootDir: tsRootDir },
      globals: { ...globals.browser },
    },
    plugins: { 'react-hooks': reactHooks },
    rules: {
      'react-hooks/rules-of-hooks': 'error',
      'react-hooks/exhaustive-deps': 'error',
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_' },
      ],
      '@typescript-eslint/no-explicit-any': 'error',
    },
  },
  coreBoundary,
  componentsBoundary,
  webBoundary,
  nativeBoundary,
  {
    files: ['*.config.{js,mjs}', '*.setup.js', 'scripts/**/*.mjs', 'example/**/*.{ts,tsx}'],
    languageOptions: { globals: { ...globals.node, ...globals.browser } },
  },
);
