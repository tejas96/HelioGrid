'use client';
import { useSessionGate } from '@heliogrid/data/react';
import type { SetupLanding } from '@heliogrid/domain';
import { bootLabel } from '@heliogrid/i18n';
import { useTranslate } from '@heliogrid/i18n/react';
import { BootSplash } from '@heliogrid/ui';
import { useRouter } from 'next/navigation';
import { type ReactNode, useEffect } from 'react';
import { LOGIN_ROUTE } from './constants';
import { UnreachableScreen } from './UnreachableScreen';

/**
 * The inside group's session gate, mounted once by the group's layout: the group needs a settled
 * session WITH a company. The group hands in the setup steps, one per setup landing, which this gate
 * draws in the group's place — required, so a layout that forgets one does not compile and can never
 * show a blank page. Nothing renders while the store is still asking who the cookies belong to.
 * Whether the group keeps its visitor is `useSessionGate`'s; a visitor it turns away goes to the
 * sign-in at `LOGIN_ROUTE`.
 *
 * A person whose access was removed while signed in is held (`S1.wrong.4`): the gate keeps them on
 * the route they are on.
 *
 * An owner who owes a setup step is inside, at the address they asked for: the step is drawn there in
 * the group's place and has no address of its own, so the link they opened is the page that follows
 * it and Back has no step to return to.
 */
export function SessionGate({
  setupSteps,
  children,
}: {
  setupSteps: Record<SetupLanding, ReactNode>;
  children: ReactNode;
}) {
  const { unreachable, landing, leaves, setupStep } = useSessionGate();
  const router = useRouter();
  const t = useTranslate();

  useEffect(() => {
    if (leaves) router.replace(LOGIN_ROUTE);
  }, [leaves, router]);

  if (unreachable) return <UnreachableScreen />;
  /* The wait — and the redirect it ends in — draws the boot splash, never a blank window. */
  if (landing === 'wait' || leaves) return <BootSplash label={bootLabel(t)} />;
  return setupStep !== null ? setupSteps[setupStep] : children;
}
