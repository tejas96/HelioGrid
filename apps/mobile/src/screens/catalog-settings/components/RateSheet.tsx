import type { PriceBookDraft } from '@heliogrid/data/react';
import { catalogVersionWords, PRICE_BOOK, rateSheetActs, rateSheetWords } from '@heliogrid/i18n';
import { useI18n } from '@heliogrid/i18n/react';
import { CatalogRateEdit, EditorSurface } from '@heliogrid/ui';
import { SheetFoot } from './SheetFoot';

/**
 * The rate sheet over the new-version sheet on the phone (owner ruling 2026-10-24). *Done* waits
 * for a name; *Cancel* leaves the draft as it was.
 */
export function RateSheet({ draft }: { draft: PriceBookDraft }) {
  const { t } = useI18n();
  const editing = draft.editing;
  const words = editing === null ? null : rateSheetWords(t, editing.rate, editing.added);
  const acts = rateSheetActs(t);
  return (
    <EditorSurface
      open={editing !== null}
      onClose={draft.cancelEdit}
      closeLabel={t(PRICE_BOOK.close)}
      showClose
      size="auto"
      zIndex={50}
      title={words?.title}
      footer={
        <SheetFoot
          cancel={acts.cancel}
          onCancel={draft.cancelEdit}
          act={acts.done}
          onAct={draft.doneEdit}
          off={editing?.nameless ?? true}
        />
      }
    >
      {editing === null || words === null ? null : (
        <CatalogRateEdit
          name={editing.rate.name}
          nameLabel={words.nameLabel}
          onName={draft.setEditName}
          basis={editing.rate.basis}
          basisLabel={words.basis}
          select={words.select}
          bases={catalogVersionWords(t).bases}
          onBasis={draft.setEditBasis}
          offered={editing.offered}
          remove={
            words.remove === null ? null : { label: words.remove, onRemove: draft.removeEdited }
          }
        />
      )}
    </EditorSurface>
  );
}
