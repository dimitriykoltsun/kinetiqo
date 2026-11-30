import { defineConfig } from 'vitest/config';

// Separate from vite.config.ts on purpose: unit tests run in Node without the
// IWSDK dev plugin (which manages the dev server and browser).
export default defineConfig({
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
});
