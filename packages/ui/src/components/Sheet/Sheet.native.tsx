import { theme } from '@heliogrid/theme';
import { useEffect, useInsertionEffect, useMemo, useRef, useState } from 'react';
import type { LayoutChangeEvent, StyleProp, ViewStyle } from 'react-native';
import { Animated, BackHandler, PanResponder, StyleSheet, View } from 'react-native';
import { colors } from '../../primitives/Color/colors';
import { Portal, SlidingPanel, usePortalBottomInset } from '../../primitives/Portal/Portal.native';
import { retryOf, surfaceStateOf } from '../UnavailableNote/UnavailableNote.read';
import { OverlayBody } from './OverlayBody.native';
import { isBodyScrolled } from './Sheet.logic';
import type { SheetDensity, SheetProps, SheetSize } from './Sheet.types';
import { SheetBackdrop } from './SheetBackdrop.native';
import { SheetScrollBody } from './SheetScrollBody.native';
import { SheetSkeleton } from './SheetSkeleton.native';
import { SheetTop } from './SheetTop.native';
import { sheetHeadOf } from './sheet-head.native';
import { percentOf, SHEET_HEIGHT, useKeyboardLift } from './use-keyboard-lift.native';
import { springHome, useSheetEntry } from './use-sheet-entry.native';
import { useSheetTuck } from './use-sheet-tuck.native';

type NativeSheetProps = SheetProps & {
  style?: StyleProp<ViewStyle>;
  bodyStyle?: StyleProp<ViewStyle>;
};

/** Past this many dp of downward drag the sheet closes instead of springing back. */
const DRAG_DISMISS = 96;

/**
 * Bottom sheet — the system's primary overlay. Springs from the bottom edge, 32dp top radius
 * (16dp functional), e5. The backdrop fades the layer behind toward white, never a dark scrim.
 *
 * THREE WEB BEHAVIOURS MAPPED FOR TOUCH:
 * · `position: fixed` has no RN equivalent, so the whole layer renders through the Portal
 *   primitive — the one thing in the system that lifts a surface out of its screen.
 * · The Esc key's partner is Android's Back: while a dismissible sheet is open, Back closes it and
 *   goes no further. The DOM focus trap has no touch equivalent; dismissal is also the backdrop
 *   tap, the drag past 96dp, the handle (a screen reader's close) and the escape gesture, and the
 *   trap becomes `accessibilityViewIsModal`, which is what hides the layer behind from a screen
 *   reader. The phone draws no ✕ (`showClose` is the desktop's).
 * · The web half clears the home-indicator band in CSS; here the app root hands the band's height
 *   to `PortalHost`, and the sheet's last line sits above it.
 * · The body scroll lock is inherent: a modal sheet's layer covers the screen; a non-modal one sets
 *   `pointerEvents="box-none"`, so the surface behind stays live and scrollable, as on the web.
 */
export function Sheet({
  open = true,
  onClose,
  closeLabel,
  title,
  status,
  subtitle,
  subtitleFace = 'sans',
  overline,
  leading,
  headerLook = 'row',
  children,
  meta,
  size = 'auto',
  density = 'expressive',
  handle = true,
  dismissible = true,
  dragToDismiss = true,
  modal = true,
  footer = null,
  read,
  loadingLabel,
  errorTitle,
  errorMessage,
  retryLabel,
  emptyTitle,
  emptyMessage,
  emptyScene,
  emptyAction = null,
  unavailableTitle,
  unavailableMessage,
  unavailableAction = null,
  style,
  bodyStyle,
  bodyScrolls = true,
}: NativeSheetProps) {
  const state = surfaceStateOf(read);
  const onRetry = retryOf(read);
  const panelRef = useRef<View>(null);
  const offset = useRef(new Animated.Value(0)).current;
  const scrollTop = useRef(0);
  const [panelHeight, setPanelHeight] = useState(0);
  const [scrolled, setScrolled] = useState(false);
  const tuck = useSheetTuck(scrolled);
  const draggable = dragToDismiss && dismissible;
  const { panelLift, bottomInset } = useKeyboardLift(open, size, usePortalBottomInset());
  /* Read through a ref kept current: Android calls the newest listener first, so re-registering on a
     new `onClose` would put a lower sheet's Back above the sheet on top of it. */
  const closeNow = useRef(onClose);
  useInsertionEffect(() => {
    closeNow.current = onClose;
  });

  /* A sheet that is not dismissible still holds Back while open: a decision is answered by its own
     buttons, never by leaving the page beneath it. */
  useEffect(() => {
    if (!open) return;
    const back = BackHandler.addEventListener('hardwareBackPress', () => {
      if (!dismissible) return true;
      const close = closeNow.current;
      close?.();
      return close !== undefined;
    });
    return () => back.remove();
  }, [open, dismissible]);

  const reducedMotion = useSheetEntry(open, panelHeight, offset);

  const pan = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_event, gesture) =>
          draggable && gesture.dy > 4 && scrollTop.current <= 0,
        onPanResponderMove: (_event, gesture) => {
          if (gesture.dy > 0) {
            offset.setValue(gesture.dy);
          }
        },
        onPanResponderRelease: (_event, gesture) => {
          if (gesture.dy > DRAG_DISMISS && onClose !== undefined) {
            /* The owner may keep the sheet — a held form asks first — so it springs home too; a
               sheet that does close starts its exit, which stops this spring on the same value. */
            onClose();
          }
          if (reducedMotion.current) {
            offset.setValue(0);
            return;
          }
          springHome(offset).start();
        },
      }),
    [draggable, onClose, offset, reducedMotion],
  );

  if (!open) return null;

  const ladder = DENSITY[density];
  const head = sheetHeadOf(
    { density, leading, headerLook, handle, overline, status, subtitle, subtitleFace, title },
    { meta, bodyScrolls, pan, tuck },
  );
  const close = dismissible ? onClose : undefined;
  const onLayout = (event: LayoutChangeEvent) => setPanelHeight(event.nativeEvent.layout.height);

  const bodyPad = [
    ladder.bodyPad,
    head.row ? styles.bodyNoTop : undefined,
    footer === null ? undefined : styles.bodyWithFooter,
    bodyStyle,
    footer === null ? clearBand(ladder.bodyPad, bottomInset) : undefined,
  ];
  const content = (
    <OverlayBody
      emptyAction={emptyAction}
      emptyMessage={emptyMessage}
      emptyScene={emptyScene}
      emptyTitle={emptyTitle}
      errorMessage={errorMessage}
      errorTitle={errorTitle}
      onRetry={onRetry}
      retryLabel={retryLabel}
      focusAfter={panelRef}
      skeleton={<SheetSkeleton density={density} label={loadingLabel} />}
      state={state}
      unavailableAction={unavailableAction}
      unavailableMessage={unavailableMessage}
      unavailableStyle={styles.unavailable}
      unavailableTitle={unavailableTitle}
      variant="sheet"
    >
      {children}
    </OverlayBody>
  );
  const footerView =
    footer === null ? undefined : (
      <View style={[styles.footer, ladder.footerPad, clearBand(ladder.footerPad, bottomInset)]}>
        {footer}
      </View>
    );
  return (
    <Portal>
      <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
        {modal ? <SheetBackdrop onClick={dismissible ? onClose : undefined} /> : null}
        <Animated.View
          /* NO `accessibilityRole`. ARIA's `dialog` has no React Native partner — the sanctioned
             NO_RN_ROLE gap, answered this way by `Modal.native` and `DetailPanel.native`. `alert` is
             not that partner: it means "urgent text, announce it now", so a sheet with a header, a
             body and a footer was announced as ONE interruption. `accessibilityViewIsModal` is what
             actually carries the modality. */
          accessibilityViewIsModal={modal}
          onAccessibilityEscape={close}
          ref={panelRef}
          onLayout={onLayout}
          style={[
            styles.panel,
            ladder.panel,
            SIZE[size],
            panelLift,
            { transform: [{ translateY: offset }] },
            style,
          ]}
        >
          <SlidingPanel panel={panelRef}>
            <SheetTop
              handle={handle}
              pan={pan}
              closeLabel={closeLabel}
              onClose={close}
              header={head.ownRow}
              tucked={head.tucked}
              hasHeaderRow={head.row}
              meta={meta}
              density={density}
            />

            {bodyScrolls ? (
              <SheetScrollBody
                flex={BODY_FLEX[size]}
                lifted={head.lifted}
                tuck={tuck}
                onScrollOffset={(top) => {
                  scrollTop.current = top;
                  setScrolled(isBodyScrolled(top));
                }}
                contentContainerStyle={bodyPad}
                foot={footerView}
              >
                {content}
              </SheetScrollBody>
            ) : (
              <>
                {/* A held body: its content bounds itself and scrolls its own part. */}
                <View style={[BODY_FLEX[size], styles.bodyHeld, bodyPad]}>{content}</View>
                {footerView}
              </>
            )}
          </SlidingPanel>
        </Animated.View>
      </View>
    </Portal>
  );
}

const styles = StyleSheet.create({
  panel: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    maxHeight: percentOf(SHEET_HEIGHT.cap),
    // biome-ignore lint/plugin/raw-white: panel — a sheet, a modal, a detail panel: a page ground over the page
    backgroundColor: colors.surface,
    ...theme.elevation.e5,
  },
  panelExpressive: {
    borderTopLeftRadius: theme.radius['r-sheet-top'],
    borderTopRightRadius: theme.radius['r-sheet-top'],
  },
  panelFunctional: {
    borderTopLeftRadius: theme.radius['rf-xl'],
    borderTopRightRadius: theme.radius['rf-xl'],
  },
  auto: {},
  half: { height: percentOf(SHEET_HEIGHT.half) },
  full: { height: percentOf(SHEET_HEIGHT.cap) },
  bodyAuto: { flexGrow: 0, flexShrink: 1 },
  bodyFill: { flexGrow: 1, flexShrink: 1 },
  bodyHeld: { minHeight: 0 },
  bodyPadExpressive: {
    paddingTop: theme.spacing['sp-3'],
    paddingHorizontal: theme.spacing['sp-5'],
    paddingBottom: theme.spacing['sp-6'],
  },
  bodyPadFunctional: {
    paddingTop: 10,
    paddingHorizontal: theme.spacing['sp-4'],
    paddingBottom: theme.spacing['sp-4'],
  },
  bodyNoTop: { paddingTop: 0 },
  bodyWithFooter: { paddingBottom: theme.spacing['sp-2'] },
  unavailable: {
    paddingTop: theme.spacing['sp-3'],
    paddingBottom: theme.spacing['sp-5'],
  },
  /* The web half fades the footer in with a luminance gradient. RN has no CSS gradient, and a
     divider line is the one thing this family may not draw — so the footer takes the same
     --surface as the body and only padding separates them. */
  footer: {
    flexShrink: 0,
    paddingTop: theme.spacing['sp-3'],
    // biome-ignore lint/plugin/raw-white: panel — a sheet, a modal, a detail panel: a page ground over the page
    backgroundColor: colors.surface,
  },
  footerExpressive: {
    paddingHorizontal: theme.spacing['sp-5'],
    paddingBottom: theme.spacing['sp-6'],
  },
  footerFunctional: {
    paddingHorizontal: theme.spacing['sp-4'],
    paddingBottom: theme.spacing['sp-4'],
  },
});

/** The last region's bottom padding, raised past the home-indicator band; nothing without one. */
function clearBand(pad: ViewStyle, bottomInset: number): ViewStyle | undefined {
  if (bottomInset === 0) return undefined;
  return { paddingBottom: Number(pad.paddingBottom ?? 0) + bottomInset };
}

interface SheetLadder {
  panel: ViewStyle;
  bodyPad: ViewStyle;
  footerPad: ViewStyle;
}

/** The density ladder as a lookup, the way the reference spells it — never a chain of branches. */
const DENSITY: Record<SheetDensity, SheetLadder> = {
  expressive: {
    panel: styles.panelExpressive,
    bodyPad: styles.bodyPadExpressive,
    footerPad: styles.footerExpressive,
  },
  functional: {
    panel: styles.panelFunctional,
    bodyPad: styles.bodyPadFunctional,
    footerPad: styles.footerFunctional,
  },
};

/** auto hugs its content (max 92%); half is 56%; full is 92%. */
const SIZE: Record<SheetSize, ViewStyle> = {
  auto: styles.auto,
  half: styles.half,
  full: styles.full,
};

/** `auto` lets the body shrink to its content; the two fixed heights make it fill instead. */
const BODY_FLEX: Record<SheetSize, ViewStyle> = {
  auto: styles.bodyAuto,
  half: styles.bodyFill,
  full: styles.bodyFill,
};
