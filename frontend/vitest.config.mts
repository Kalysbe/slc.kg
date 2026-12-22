import { defineConfig } from 'vitest/config';
import tsconfigPaths from 'vite-tsconfig-paths';

export default defineConfig({
  plugins: [tsconfigPaths()],
  test: {
    environment: 'node',
    // The tests check the content that ships with the site, not what the local admin panel published.
    env: { CMS_CONTENT_DIR: '' },
    include: ['src/**/*.test.{ts,tsx}'],
  },
});
