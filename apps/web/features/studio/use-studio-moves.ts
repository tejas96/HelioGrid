'use client';
import { useRouter } from 'next/navigation';
import { LOGIN_ROUTE } from '../auth';
import { designPath, designSitePath } from '../shell';

/**
 * The web's own moves off a studio page: the router. The lead, the leads list and the Proposals
 * page have no screen until the new front end draws them, so each way out lands on the sign-in
 * page, which the new front end builds first.
 */
export function useStudioMoves() {
  const router = useRouter();
  return {
    toLeads: () => router.push(LOGIN_ROUTE),
    toProposals: () => router.push(LOGIN_ROUTE),
    toLead: (_leadId: string) => router.push(LOGIN_ROUTE),
    /** The design's own page, in place of the Site details that started it: Back skips the form. */
    toDesign: (designId: string, fromProposals = false) =>
      router.replace(designPath(designId, fromProposals)),
    toSiteDetails: (designId: string, fromProposals = false) =>
      router.push(designSitePath(designId, fromProposals)),
    /** Site details in place of the studio: its save or Cancel opens the studio again in its place. */
    swapToSiteDetails: (designId: string, fromProposals = false) =>
      router.replace(designSitePath(designId, fromProposals)),
  };
}

export type StudioMoves = ReturnType<typeof useStudioMoves>;
