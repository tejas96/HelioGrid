import { theme } from '@heliogrid/theme';
import { useLayoutEffect, useMemo, useRef } from 'react';
import type { GestureResponderEvent } from 'react-native';
import { PanResponder, StyleSheet, View } from 'react-native';
import { colors } from '../../primitives/Color/colors';
import { ShellGlyph } from '../AppShell/ShellGlyph.native';
import { StatusMark } from '../StatusMark/StatusMark.native';
import type { MapPin, MapSurfaceWords } from './MapSurface.types';
import { MAP_PIN_COLOR } from './MapTokens.native';
import { MAP_PIN_TIP, pinReadingOf } from './map-placement';

interface MapLocationPinProps {
  pin: MapPin;
  pinState: 'pending' | 'confirmed';
  /** The pin rides the fixed centre until it has coordinates of its own. */
  fixed: boolean;
  draggable: boolean;
  /** Page coordinates of the finger; the surface turns them into percentages. */
  onDragTo: (pageX: number, pageY: number) => void;
  words: Pick<MapSurfaceWords, 'pinPending' | 'pinConfirmed' | 'draggable'>;
}

/**
 * The room the pin's column lays out in, centred on the point: a zero-wide anchor alone gave the
 * label no width, and its words folded to nothing.
 */
const COLUMN_ROOM = 240;

const styles = StyleSheet.create({
  /* Zero-box anchor: the web half uses translate(-50%,-100%), which RN has no equivalent for
     on an auto-sized absolute view. The column hangs from it by its foot, so the pin's tip — not
     its box — stands on the point (`MAP_PIN_TIP`). */
  anchor: { position: 'absolute', width: 0, height: 0, zIndex: 2 },
  column: {
    position: 'absolute',
    bottom: -MAP_PIN_TIP,
    left: -COLUMN_ROOM / 2,
    width: COLUMN_ROOM,
    alignItems: 'center',
    gap: theme.spacing['sp-1'],
  },
  label: { alignSelf: 'center', ...theme.elevation.e2 },
  hit: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  halo: {
    position: 'absolute',
    width: 30,
    height: 30,
    borderRadius: theme.radius['r-pill'],
    backgroundColor: colors.accent,
    opacity: 0.16,
  },
});

/**
 * PENDING vs CONFIRMED, **in words first**. Pending is an accent pin with a hollow core, a soft
 * halo and the words "Pin pending"; confirmed is a filled success pin with a tick and "Location
 * confirmed". Neither reading rests on the colour — the words carry it, and StatusMark adds the
 * non-colour glyph the DS requires of any state.
 */
export function MapLocationPin({
  pin,
  pinState,
  fixed,
  draggable,
  onDragTo,
  words,
}: MapLocationPinProps) {
  const { confirmed, name, spokenName, x, y } = pinReadingOf(
    pin,
    pinState,
    fixed,
    draggable,
    words,
  );
  const colour = MAP_PIN_COLOR[pinState];
  const drag = useRef(onDragTo);
  useLayoutEffect(() => {
    drag.current = onDragTo;
  });

  /* Pointer capture on the web; the responder system here. Same event either way: the finger's
     position becomes a percentage on the surface. */
  const responder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => draggable,
        onMoveShouldSetPanResponder: () => draggable,
        onPanResponderMove: (event: GestureResponderEvent) => {
          drag.current(event.nativeEvent.pageX, event.nativeEvent.pageY);
        },
        onPanResponderRelease: (event: GestureResponderEvent) => {
          drag.current(event.nativeEvent.pageX, event.nativeEvent.pageY);
        },
      }),
    [draggable],
  );

  return (
    <View style={[styles.anchor, { left: `${x}%`, top: `${y}%` }]} pointerEvents="box-none">
      <View style={styles.column} pointerEvents="box-none">
        <StatusMark style={styles.label} tone={confirmed ? 'success' : 'accent'} label={name} />
        <View
          accessibilityRole="image"
          accessibilityLabel={spokenName}
          style={styles.hit}
          pointerEvents={draggable ? 'auto' : 'none'}
          {...(draggable ? responder.panHandlers : {})}
        >
          {confirmed ? null : <View style={styles.halo} />}
          <ShellGlyph
            name={confirmed ? 'pin-check' : 'pin'}
            size="lg"
            ink={colour}
            // biome-ignore lint/plugin/raw-white: over-media — a chip, a thumbnail or a control drawn over a photograph or a map
            fill={colors.surface}
          />
        </View>
      </View>
    </View>
  );
}
