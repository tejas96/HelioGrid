'use client';
import { can, holdsOutright } from '@heliogrid/domain';
import { useMemo } from 'react';
import type { PanelsScreen } from './panels-screen-view';
import { useSession } from './use-session';

/** What the reader's role allows of the catalog from here: a panel of their own added, and its price. */
export function usePanelRights(editable: boolean): PanelsScreen['rights'] {
  const roles = useSession().user?.tenant?.roles;
  return useMemo(() => {
    const held = roles ?? [];
    const prices = holdsOutright(held, 'onboarding.manage_catalog');
    return {
      adds: editable && (prices || can(held, 'onboarding.add_own_catalog_items')),
      prices,
    };
  }, [roles, editable]);
}
