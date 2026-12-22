import * as migration_20261222_084808_initial from './20261222_084808_initial.ts';

export const migrations = [
  {
    up: migration_20261222_084808_initial.up,
    down: migration_20261222_084808_initial.down,
    name: '20261222_084808_initial'
  },
];
