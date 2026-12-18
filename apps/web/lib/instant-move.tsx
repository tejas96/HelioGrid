'use client';
import { usePathname } from 'next/navigation';
import { createContext, type ReactNode, useEffect, useState } from 'react';

interface Move {
  readonly from: string;
  readonly to: string;
}

interface MoveState {
  readonly move: Move | null;
  readonly setMove: (move: Move) => void;
}

const MoveContext = createContext<MoveState | null>(null);

/**
 * Holds the address a press is on its way to, so the sidebar and the settings side list light the
 * pressed item at once instead of when the next page arrives. Mounted once by the shell.
 */
export function InstantMoveProvider({ children }: { children: ReactNode }) {
  const [move, setMove] = useState<Move | null>(null);
  const pathname = usePathname();
  /* A move ends the moment the address leaves where it started: kept, Back to that address would
     still light the page it went to. */
  useEffect(() => {
    if (move !== null && pathname !== move.from) setMove(null);
  }, [pathname, move]);
  return <MoveContext.Provider value={{ move, setMove }}>{children}</MoveContext.Provider>;
}
