'use client';
import { useSession } from '@raylinea/data/react';
import { connectionWords } from '@raylinea/i18n';
import { useTranslate } from '@raylinea/i18n/react';
import { NoConnection } from '@raylinea/ui';

/**
 * A boot check with no answer keeps the session and asks again (`M01-07`); it never sends the
 * person to the sign-in. The inside group's gate shows it while it waits on that check.
 */
export function UnreachableScreen() {
  const { retryBoot } = useSession();
  const t = useTranslate();
  return <NoConnection {...connectionWords(t)} onRetry={retryBoot} />;
}
