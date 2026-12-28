import { tmpdir } from 'node:os';
import path from 'node:path';
import { defineConfig, mergeConfig } from 'vitest/config';
import base from '../../vitest.config.mts';

// Run the isolated form tests without loading any environment files or sharing Vite's cache.
export default mergeConfig(base, defineConfig({
  envDir: false, cacheDir: path.join(tmpdir(), 'slc-applications-vitest'),
}));
