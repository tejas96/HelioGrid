import type { ReactNode } from 'react';
import { SessionGate } from '../../features/auth';
import { InstantMoveProvider } from '../../lib/instant-move';
import { LeaveGuardProvider } from '../../lib/leave-guard';

/**
 * The inside group — signed in with a company. The gate lives here once; a page under this folder
 * holds none. Every page is drawn alone, inside the leave guard and the instant move. The setup
 * steps have no screen until the new front end draws them, so an owner who still owes one sees the
 * page they opened.
 */
export default function InsideLayout({ children }: { children: ReactNode }) {
  const page = (
    <LeaveGuardProvider>
      <InstantMoveProvider>{children}</InstantMoveProvider>
    </LeaveGuardProvider>
  );
  return (
    <SessionGate
      need="signed-in"
      setupSteps={{
        'language-step': page,
        'what-you-sell-step': page,
        'company-profile-step': page,
        'invite-team-step': page,
        'ready-step': page,
      }}
    >
      {page}
    </SessionGate>
  );
}
