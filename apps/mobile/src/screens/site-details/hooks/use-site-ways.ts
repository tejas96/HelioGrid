import {
  CommonActions,
  type NavigationAction,
  useNavigation,
  useNavigationState,
  usePreventRemove,
} from '@react-navigation/native';
import { useRef } from 'react';
import { tabRoute } from '../../shell/doors';
import { useOpenTab } from '../../shell/use-open-tab';
import { useToDesign } from './use-to-design';

/** The ways back that take a page off the top: the bar's, the iPhone's swipe and Android's Back. */
const BACK_KINDS: readonly string[] = ['GO_BACK', 'POP'];

/**
 * A way back from Site details, past the studio below it. It keeps what React Navigation marked on
 * the action, so this page is not asked again and the studio below is asked for its unsent work.
 * A studio at the stack's foot (opened from a link or a notice) has nothing to go back to: the lead
 * opens in their place.
 */
function pastStudio(action: NavigationAction, index: number, leadId: string | null) {
  if (index >= 2 || leadId === null) return { ...action, type: 'POP', payload: { count: 2 } };
  const lead = CommonActions.reset({
    index: 0,
    routes: [{ name: 'LeadDetail', params: { leadId } }],
  });
  return { ...action, ...lead };
}

/**
 * Site details' ways out on the phone, as the web's: a way back leaves the design, to where it was
 * opened from (its lead, mostly); Cancel and a save go to the design's studio. The studio's step
 * arrow opens this page over the studio, so a way back passes the studio too, never into it —
 * Roof and Site are side by side, not one under the other. Each way out is held while a change
 * stands (`ask`), and the studio below holds it while it has unsent work.
 */
export function useSiteWays(input: {
  readonly designId: string;
  /** The design has its place: its studio is the one way to it. */
  readonly started: boolean;
  readonly leadId: string | null;
  /** The form holds a change: a way out asks first. */
  readonly changed: boolean;
  readonly ask: (go: () => void) => void;
}) {
  const navigation = useNavigation();
  const openTab = useOpenTab();
  const toDesign = useToDesign();
  const { designId, started, leadId, changed, ask } = input;
  const studioBelow = useNavigationState((state) => {
    const below = state.routes[state.index - 1];
    const params = below?.params as { designId?: string } | undefined;
    return below?.name === 'Design' && params?.designId === designId;
  });
  // A move to the studio itself goes where it says, not past it.
  const toStudio = useRef(false);
  // The person already chose to leave: what follows from it (the studio's own ask) is not asked here again.
  const released = useRef(false);
  const past = started && studioBelow;
  usePreventRemove(changed || past, ({ data }) => {
    const { action } = data;
    if (released.current) {
      navigation.dispatch(action);
      return;
    }
    const leaving = past && !toStudio.current && BACK_KINDS.includes(action.type);
    const out = leaving ? pastStudio(action, navigation.getState()?.index ?? 0, leadId) : action;
    const go = () => {
      released.current = true;
      navigation.dispatch(out);
    };
    if (changed) ask(go);
    else go();
  });
  const back = () => {
    if (navigation.canGoBack()) navigation.goBack();
    else if (leadId !== null) navigation.navigate('LeadDetail', { leadId });
    else openTab(tabRoute.leads);
  };
  const design = (id: string, saved: boolean) => {
    toStudio.current = true;
    try {
      toDesign(id, saved);
    } finally {
      toStudio.current = false;
    }
  };
  return {
    back,
    /** Cancel: a started design's studio; else the same way out as back. */
    cancel: () => (started ? design(designId, false) : back()),
    /** A save, and a reader's way to the design: the studio. */
    toDesign: design,
  };
}
