export type Version = { id: number; lang?: string | null; translationGroup?: string | null };

/** The article of each language, by translation group. */
export function versionsByStory(docs: Version[]): Map<string, Record<string, number>> {
  const stories = new Map<string, Record<string, number>>();
  for (const { id, lang, translationGroup } of docs) {
    if (!lang || !translationGroup) continue;
    stories.set(translationGroup, { ...stories.get(translationGroup), [lang]: id });
  }
  return stories;
}
