import path from 'node:path';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// Consumer setup for the RNW pattern: alias react-native to react-native-web
// and resolve the library's web platform entry directly.
export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      'react-native': 'react-native-web',
      'wysiwyg-lite': path.resolve(__dirname, '../src/index.ts'),
    },
  },
});
