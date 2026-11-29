import type { EnergyAnswer, EnergySourceOfRecord, SunEnergyAnswer } from '@heliogrid/contracts';
import type { Coordinate } from '@heliogrid/domain';

/**
 * The energy source under test and on a machine with no network: it answers what it was told to,
 * and until told it does not answer — exactly a source that is down — so a suite never reaches a
 * third party and the fallback is the default path it proves.
 */
export class MemoryEnergySource implements EnergySourceOfRecord {
  private answer: EnergyAnswer | null = null;
  /** Every point asked, in order: a proof that a cached point is not asked again. */
  readonly asked: Coordinate[] = [];

  answerWith(answer: EnergyAnswer | null): void {
    this.answer = answer;
  }

  async monthlyYield(point: Coordinate): Promise<EnergyAnswer> {
    this.asked.push(point);
    if (this.answer === null) throw new Error('the energy source did not answer');
    return this.answer;
  }

  /**
   * The sun's energy: until told, none to give (as over the sea), so a suite that never asks for
   * it sees no energy and no gap; `'down'` rejects, as a source that does not answer.
   */
  private sun: SunEnergyAnswer | null | 'down' = null;
  /** Every point the sun's energy was asked for, in order: a proof that a kept place is not asked again. */
  readonly sunAsked: Coordinate[] = [];

  sunEnergyWith(answer: SunEnergyAnswer | null | 'down'): void {
    this.sun = answer;
  }

  async sunEnergyAt(point: Coordinate): Promise<SunEnergyAnswer | null> {
    this.sunAsked.push(point);
    if (this.sun === 'down') throw new Error('the energy source did not answer');
    return this.sun;
  }
}
