import { type NavigationAction, useNavigation, usePreventRemove } from '@react-navigation/native';
import { useRef, useState } from 'react';

/**
 * The studio's way out on the phone while its page holds unsent work (`T-M05-002`, A5): the
 * iPhone's swipe-back is held and handed to the page, whose leave ask — the web's own — says
 * `leave` only on the person's choice. Then the held way out goes on; the studio's own way back
 * (`back`) leaves once the page has asked.
 */
export function useStudioLeave(back: () => void) {
  const navigation = useNavigation();
  const [unsent, setUnsent] = useState(false);
  const [leaveAsks, setLeaveAsks] = useState(0);
  const held = useRef<NavigationAction | null>(null);
  const chosen = useRef(false);
  usePreventRemove(unsent, ({ data }) => {
    if (chosen.current) {
      navigation.dispatch(data.action);
      return;
    }
    held.current = data.action;
    setLeaveAsks((asks) => asks + 1);
  });
  const leave = () => {
    // The page asked first, when it had anything to ask: the way out goes on.
    chosen.current = true;
    const action = held.current;
    held.current = null;
    if (action === null) back();
    else navigation.dispatch(action);
  };
  return { leave, onUnsent: setUnsent, leaveAsks };
}
