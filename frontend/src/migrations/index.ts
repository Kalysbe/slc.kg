import * as migration_20261222_084808_initial from './20261222_084808_initial.ts';
import * as migration_20261223_051414_page_header_photo from './20261223_051414_page_header_photo.ts';
import * as migration_20261223_055116_visits from './20261223_055116_visits.ts';
import * as migration_20261223_064033_documents from './20261223_064033_documents.ts';
import * as migration_20261223_075509_map_figures from './20261223_075509_map_figures.ts';
import * as migration_20261223_080724_map_totals from './20261223_080724_map_totals.ts';
import * as migration_20261223_084000_no_html_format from './20261223_084000_no_html_format.ts';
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
    up: migration_20261223_055116_visits.up,
    down: migration_20261223_055116_visits.down,
    name: '20261223_055116_visits',
  },
  {
    up: migration_20261223_064033_documents.up,
    down: migration_20261223_064033_documents.down,
    name: '20261223_064033_documents',
  },
  {
    up: migration_20261223_075509_map_figures.up,
    down: migration_20261223_075509_map_figures.down,
    name: '20261223_075509_map_figures',
  },
  {
    up: migration_20261223_080724_map_totals.up,
    down: migration_20261223_080724_map_totals.down,
    name: '20261223_080724_map_totals',
  },
  {
    up: migration_20261223_084000_no_html_format.up,
    down: migration_20261223_084000_no_html_format.down,
    name: '20261223_084000_no_html_format',
  },
  {
    up: migration_20261223_100000_green_leasing_languages.up,
    down: migration_20261223_100000_green_leasing_languages.down,
    name: '20261223_100000_green_leasing_languages'
  },
];
