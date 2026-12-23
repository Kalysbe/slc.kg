import * as migration_20261222_084808_initial from './20261222_084808_initial.ts';
import * as migration_20261223_051414_page_header_photo from './20261223_051414_page_header_photo.ts';
import * as migration_20261223_100000_green_leasing_languages from './20261223_100000_green_leasing_languages.ts';

export const migrations = [
  {
    up: migration_20261222_084808_initial.up,
    down: migration_20261222_084808_initial.down,
    name: '20261222_084808_initial',
  },
  {
    up: migration_20261223_051414_page_header_photo.up,
    down: migration_20261223_051414_page_header_photo.down,
    name: '20261223_051414_page_header_photo',
  },
  {
    up: migration_20261223_100000_green_leasing_languages.up,
    down: migration_20261223_100000_green_leasing_languages.down,
    name: '20261223_100000_green_leasing_languages'
  },
];
