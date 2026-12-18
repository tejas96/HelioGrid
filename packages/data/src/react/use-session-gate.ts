'use client';
import { isSetupLanding, type SessionLanding, type SetupLanding } from '@heliogrid/domain';
import { useLanding } from './use-landing';
import { useSession } from './use-session';
import { useSessionPhase } from './use-session-phase';

/**
 * The inside group's gate, assembled once (`F7-30`): where the visitor belongs and whether the
 * group keeps them. The group needs a settled session WITH a company. The landing is a decision,
 * never a route — the app maps it to its own.
 */
interface SessionGateView {
  /** The boot check got no answer (`M01-07`): the gate draws the retry screen in the group's place. */
  readonly unreachable: boolean;
  /** Where the visitor belongs (`useLanding`); `wait` while nothing is known, and nothing renders. */
  readonly landing: SessionLanding;
  /** The visitor does not belong inside: the gate sends them to the sign-in. */
  readonly leaves: boolean;
  /** The setup step drawn in the group's place; `null` draws the group's page. */
  readonly setupStep: SetupLanding | null;
}

/**
 * Fills `SessionGateView`. The phase is computed here, once per gate, because it owns a dwell timer
 * (`useSessionPhase`). The landing itself is `landingFor`, so `M01-10`'s rule is answered once.
 */
export function useSessionGate(): SessionGateView {
  const { unreachable } = useSession();
  const landing = useLanding(useSessionPhase());
  return {
    unreachable,
    landing,
    leaves: leaves(landing),
    setupStep: isSetupLanding(landing) ? landing : null,
  };
}

/**
 * Whether a visitor does not belong inside. The group keeps a person who belongs inside with a
 * company, one held there, and one who owes a setup step, which is drawn there.
 */
function leaves(landing: SessionLanding): boolean {
  if (landing === 'wait') return false;
  return !(landing === 'home' || landing === 'access-removed' || isSetupLanding(landing));
}
