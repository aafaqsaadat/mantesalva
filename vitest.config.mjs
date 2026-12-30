import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['tests/unit/**/*.test.{js,mjs,cjs,ts}'],
    exclude: ['tests/*.spec.js', 'node_modules/**'],
  },
});
