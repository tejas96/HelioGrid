import { createTranslator, findingListWords } from '@raylinea/i18n';
import { FindingList, type FindingListProps } from '@raylinea/ui';

const en = await createTranslator('en');
const words = findingListWords(en.t);

/**
 * `FindingList` with its words bound in the browser: `heading`, `openCount` and the others are
 * functions the list calls while it renders, so they cannot be handed to `mount`.
 */
export function WordedFindingList(props: Omit<FindingListProps, 'words'>) {
  return <FindingList {...props} words={words} />;
}
