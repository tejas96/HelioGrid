import type { TranslatedText } from '@raylinea/contracts';
import type { TeamConfirmWords } from '@raylinea/ui';
import { Button, TeamConfirm } from '@raylinea/ui';
import { useState } from 'react';

/** An act that opens the Team confirm and shuts it on Cancel — the focus return needs both in the browser. */
export function TeamConfirmStory({ act, words }: { act: TranslatedText; words: TeamConfirmWords }) {
  const [open, setOpen] = useState(false);
  return (
    <div>
      <Button variant="secondary" onClick={() => setOpen(true)}>
        {act}
      </Button>
      <TeamConfirm
        words={open ? words : null}
        busy={false}
        onGo={() => setOpen(false)}
        onLeave={() => setOpen(false)}
      />
    </div>
  );
}
