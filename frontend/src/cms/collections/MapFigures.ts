import { APIError, type CollectionConfig, type Field, type GlobalConfig } from 'payload';
import { canPublish, canWrite } from '../access.ts';
import { INDUSTRIES, totalsOf } from '../mapMapping.ts';
import { MAP_REGIONS } from '../mapRegions.ts';
import { publishGlobal, publishHooks } from '../publishHooks.ts';

const options = (regions: typeof MAP_REGIONS) => regions.map((r) => ({ value: String(r.id), label: r.name }));
const parentOf = (id: string) => String(MAP_REGIONS.find((r) => String(r.id) === id)?.parent);

const figure = (name: string, ru: string, en: string, step: number): Field => ({
  name, type: 'number', required: true, defaultValue: 0, min: 0, label: { ru, en }, admin: { width: '50%', step },
});

const total = (name: string, ru: string, en: string): Field => ({
  name, type: 'number', index: true, label: { ru, en },
  admin: { position: 'sidebar', readOnly: true, description: { ru: 'Считается при сохранении', en: 'Added up when saved' } },
});

/** Leasing figures of the map on the home pages: one record per place; the site adds them up by district, region and country. */
export const MapFigures: CollectionConfig = {
  slug: 'map-figures',
  labels: { singular: { ru: 'Населённый пункт на карте', en: 'Place on the map' }, plural: { ru: 'Показатели на карте', en: 'Map figures' } },
  defaultSort: ['-totalAmount', '-totalEquipment', 'title'],
  admin: {
    useAsTitle: 'title',
    defaultColumns: ['title', 'region', 'districts', 'totalEquipment', 'totalAmount', 'updatedAt'],
    listSearchableFields: ['title', 'code'],
    group: { ru: 'Контент', en: 'Content' },
    description: {
      ru: 'Цифры карты на главной странице. Меняйте их у айыл аймаков и городов: итоги по районам, областям и стране сайт считает сам. После сохранения цифры сразу появляются на сайте.',
      en: 'Figures of the map on the home page. Change them per place: the site adds them up by district, region and country. A save is on the site at once.',
    },
  },
  access: { read: canWrite, create: canPublish, update: canPublish, delete: canPublish }, // no drafts here: a save is on the site at once
  hooks: {
    ...publishHooks,
    beforeChange: [async ({ data, originalDoc, req }) => {
      // The site finds a place's figures by its code: a second place with the same code would show both sums.
      // (WordPress had a few such pairs; they are left alone until their code is changed.)
      if (typeof data.code === 'string' && data.code !== originalDoc?.code) {
        const { docs } = await req.payload.find({ collection: 'map-figures', where: { code: { equals: data.code } }, limit: 1, depth: 0, overrideAccess: true, req });
        if (docs[0] && docs[0].id !== originalDoc?.id) throw new APIError(`Код территории уже занят: «${docs[0].title}»`, 400, undefined, true);
      }
      return { ...data, ...totalsOf({ ...originalDoc, ...data }) };
    }],
  },
  fields: [
    { name: 'title', type: 'text', required: true, label: { ru: 'Название', en: 'Name' } },
    {
      type: 'tabs',
      tabs: [
        {
          label: { ru: 'Показатели', en: 'Figures' },
          fields: [
            ...INDUSTRIES.map(({ key, ru, en }): Field => ({
              type: 'row',
              fields: [
                figure(`${key}_equipment_quantity`, `${ru}: техника, шт.`, `${en}: machines`, 1),
                figure(`${key}_leasing_amount`, `${ru}: сумма, млн сом`, `${en}: million soms`, 0.01),
              ],
            })),
          ],
        },
        {
          label: { ru: 'Территория', en: 'Territory' },
          description: { ru: 'Где это место на карте. При обновлении цифр здесь ничего менять не нужно.', en: 'Where the place is on the map. Nothing to change here when the figures are updated.' },
          fields: [
            {
              type: 'row',
              fields: [
                { name: 'region', type: 'select', required: true, options: options(MAP_REGIONS.filter((r) => !r.parent)), label: { ru: 'Область', en: 'Region' }, admin: { width: '50%' } },
                {
                  name: 'districts', type: 'select', hasMany: true, options: options(MAP_REGIONS.filter((r) => r.parent)), label: { ru: 'Район или город', en: 'District or city' },
                  filterOptions: ({ options: all, data }) => all.filter((o) => parentOf(typeof o === 'string' ? o : o.value) === data?.region),
                  admin: { width: '50%', description: { ru: 'Сначала выберите область. У Бишкека районов нет', en: 'Choose the region first. Bishkek has none' } },
                },
              ],
            },
            {
              name: 'code', type: 'text', required: true, index: true, label: { ru: 'Код территории', en: 'Territory code' },
              admin: { description: { ru: 'Код СОАТЕ, например 41706 211 807 00 0. У каждого места свой', en: 'SOATE code, one per place' } },
            },
          ],
        },
      ],
    },
    total('totalEquipment', 'Техника всего, шт.', 'Machines, total'),
    total('totalAmount', 'Сумма всего, млн сом', 'Million soms, total'),
    { name: 'wpId', type: 'number', unique: true, index: true, admin: { hidden: true } },
  ],
};

export const MapReport: GlobalConfig = {
  slug: 'map-report',
  label: { ru: 'Дата отчёта карты', en: 'Map report date' },
  admin: { group: { ru: 'Контент', en: 'Content' }, description: { ru: 'Дата под картой на главной странице: «Дата формирования отчёта».', en: 'The date under the map on the home page.' } },
  access: { read: canWrite, update: canPublish },
  hooks: { afterChange: [publishGlobal] },
  fields: [{ name: 'date', type: 'date', required: true, label: { ru: 'Дата формирования отчёта', en: 'Report date' }, admin: { date: { pickerAppearance: 'dayOnly', displayFormat: 'dd.MM.yyyy' } } }],
};
