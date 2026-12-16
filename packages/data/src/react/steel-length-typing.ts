import { feetAndInches, lengthTypedOf, type MeasurementSystem } from '@heliogrid/domain';

/**
 * How a person types a length of the steel (`T-M05-005`, §14 row 128): the box's words for a length,
 * what the box reads — metres, or in feet `6 9`, `6'9` and `6.75` alike, a comma a point — and the
 * step of − and +: 5 cm, or an inch.
 */
export interface SteelLengthTyping {
  /** Feet are on: the box takes ′ and ″, and holds no unit of its own. */
  readonly feet: boolean;
  readonly step: number;
  readonly text: (metres: number) => string;
  readonly read: (text: string) => number | null;
}

const STEP_M = 0.05;
const INCH_M = 0.0254;
const CENTIMETRE_DIGITS = 2;

/** The typing of a length in the reader's units. */
export function steelLengthTypingOf(units: MeasurementSystem): SteelLengthTyping {
  const feet = units === 'imperial';
  return {
    feet,
    step: feet ? INCH_M : STEP_M,
    text: (metres) => {
      if (!feet) return metres.toFixed(CENTIMETRE_DIGITS);
      const { feet: whole, inches } = feetAndInches(metres);
      return `${whole}′ ${inches}″`;
    },
    read: (text) => lengthTypedOf(text, units),
  };
}
