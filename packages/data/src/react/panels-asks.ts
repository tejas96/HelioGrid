import { type PanelSetup, type Roof, roofKindOf, type StudioDocument } from '@heliogrid/domain';
import { PANEL_LIES, type RoofAsk } from '@heliogrid/domain/studio-kernel';

/**
 * How each roof of a design is asked to be laid (`T-M05-004`): as a person last chose on its card,
 * else as its roof starts. A choice a later build wrote and this one does not know reads as none.
 */
const lieOf = (setup: PanelSetup | undefined) =>
  PANEL_LIES.find((lie) => lie === setup?.lie) ?? PANEL_LIES[0];

/** One roof's ask; `null` where a person took its panels off. */
export function roofAskOf(roof: Roof, setup: PanelSetup | undefined): RoofAsk | null {
  if (setup?.none === true) return null;
  const { way, shady, closer, over, sidesOff } = setup ?? {};
  return {
    on: roof.id,
    hold: setup?.hold ?? null,
    lie: lieOf(setup),
    ...(way === undefined ? {} : { way }),
    ...(shady === undefined ? {} : { shady }),
    ...(closer === undefined ? {} : { closer }),
    ...(over === undefined ? {} : { over }),
    ...(sidesOff === undefined ? {} : { sidesOff }),
  };
}

/** Every roof of the design as it is laid now; a hole is no roof. */
export function roofAsksOf(document: StudioDocument): readonly RoofAsk[] {
  const setups = new Map((document.panels?.setups ?? []).map((setup) => [setup.on, setup]));
  return document.roofs
    .filter((roof) => roofKindOf(roof) !== 'hole')
    .flatMap((roof) => roofAskOf(roof, setups.get(roof.id)) ?? []);
}
