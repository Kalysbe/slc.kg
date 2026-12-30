/** Answer of /cms-api/page-form, read by the page form's components (src/cms/components/ImagePicker.tsx). */
export type FormImage = {
  /** Id used inside pages; null: a header photo, known only by its address. */
  id: string | null;
  url: string;
  thumb: string;
  title: string;
  /** From the media library of the admin panel; the others came with the old site. */
  own: boolean;
  /** The library has the same picture: shown where it is used, not offered twice. */
  copy?: boolean;
};

export type PageForm = {
  images: FormImage[];
  /** The page's own header photo; '' if it has none; null if the page has no header with a title. */
  header: string | null;
  /** Address of the page on the site; null if it is not shown there. */
  view: string | null;
};
