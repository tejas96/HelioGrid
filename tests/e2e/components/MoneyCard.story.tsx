import type { ProjectMoneyGlance } from '@raylinea/contracts';
import { createTranslator, moneyCardWords } from '@raylinea/i18n';
import { MoneyCard } from '@raylinea/ui';

const en = await createTranslator('en');

/** The project's Money card, its words bound in the browser (its lines are functions it calls while it renders). */
export function MoneyCardOnAProject({ money }: { money: ProjectMoneyGlance }) {
  return (
    <MoneyCard
      money={money}
      today="2026-11-14"
      words={moneyCardWords(en.t)}
      onOpen={() => undefined}
    />
  );
}
