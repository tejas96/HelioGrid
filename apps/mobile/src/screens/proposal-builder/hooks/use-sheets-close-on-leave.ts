import type { ProposalBuilderScreen } from '@heliogrid/data/react';
import { useNavigation } from '@react-navigation/native';
import { useEffect, useInsertionEffect, useRef } from 'react';

/**
 * The builder's sheets are drawn through the app's one portal, above every screen, so a link that
 * opens another screen over the builder left the sheet open over it → each sheet closes as the
 * builder leaves view.
 */
export function useSheetsCloseOnLeave(screen: ProposalBuilderScreen): void {
  const navigation = useNavigation();
  const closeAll = () => {
    const { closeSteps, closePreview, check, parts } = screen;
    closeSteps();
    closePreview();
    check.close();
    parts.closeEdit();
    parts.closeAdd();
    parts.close();
  };
  const closeAllNow = useRef(closeAll);
  useInsertionEffect(() => {
    closeAllNow.current = closeAll;
  });
  useEffect(() => navigation.addListener('blur', () => closeAllNow.current()), [navigation]);
}
