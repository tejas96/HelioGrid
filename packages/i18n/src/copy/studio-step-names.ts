import type { StudioStep } from '@heliogrid/domain';

/** Each studio step's name, as the step rail and the bar say it. */
export const STEP_NAME = {
  site: /*i18n*/ { id: 'Site' },
  roof: /*i18n*/ { id: 'Roof' },
  objects: /*i18n*/ { id: 'Objects' },
  panels: /*i18n*/ { id: 'Panels' },
  structure: /*i18n*/ { id: 'Structure' },
  wiring: /*i18n*/ { id: 'Wiring' },
  result: /*i18n*/ { id: 'Result' },
} as const satisfies Record<StudioStep, unknown>;
