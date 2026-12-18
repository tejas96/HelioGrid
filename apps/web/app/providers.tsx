'use client';
import { UI_SOURCE_LOCALE, type UiLanguage } from '@heliogrid/contracts';
import { createDataLayer } from '@heliogrid/data';
import { DataProvider, useSession } from '@heliogrid/data/react';
import { uiLanguageOfTag } from '@heliogrid/domain';
import {
  createI18nRuntime,
  disclosureWords,
  type I18nRuntime,
  provenanceWords,
} from '@heliogrid/i18n';
import { LanguageFollowsUser, type LocaleChange, useI18n } from '@heliogrid/i18n/react';
import {
  DisclosureWordsProvider,
  MarketProvider,
  PortalHost,
  ProvenanceWordsProvider,
} from '@heliogrid/ui';
import { type ReactNode, useCallback, useState } from 'react';
import { API_URL } from '../lib/env';
import { inPhoneWebView, tokenFromPhone } from '../lib/web-view-host';

/**
 * App-wide providers: the shared data layer (transport, repositories, session) plus the
 * Lingui catalog (per-USER language, D25 — switching re-renders immediately).
 * No `storage`: the browser owns the session cookie (see TokenStorage in @heliogrid/data).
 */
export function Providers({ children }: { children: ReactNode }) {
  /*
   * Built PER MOUNT, never at module scope. The session store holds mutable state in a
   * closure, and Next evaluates this module on the SERVER too, where module scope is
   * shared across every request — one visitor's session would be readable by the next.
   * A module-scope store would be a live identity leak, because the store asks the server
   * who the cookies belong to. Same reason DataProvider builds its QueryClient in a useState
   * initialiser.
   *
   * The i18n runtime is here for the SAME reason and used to be the counter-example: a
   * module-level `setupI18n('en')` meant one shared, mutable active locale for every
   * concurrent server render.
   */
  const [i18nRuntime] = useState(() => createI18nRuntime(UI_SOURCE_LOCALE));
  // Inside a native app's web view the page is signed in with the token that app lends it.
  const [dataLayer] = useState(() =>
    createDataLayer({
      baseUrl: API_URL,
      language: () => i18nRuntime.locale,
      ...(inPhoneWebView() ? { borrowed: tokenFromPhone() } : {}),
    }),
  );
  const [device] = useState(deviceLanguage);

  return (
    <DataProvider layer={dataLayer}>
      <SessionLanguage runtime={i18nRuntime} device={device}>
        {/* The launch market until a tenant's pack is read — an open page has no tenant — and the
            ONE portal host every menu, sheet and modal escapes its screen through. */}
        <ReaderMarket>
          <PortalHost>{children}</PortalHost>
        </ReaderMarket>
      </SessionLanguage>
    </DataProvider>
  );
}

/**
 * The browser's first language where the set holds it (`F3-03`), else null — never the source
 * language in its place: a device outside the set must stay distinguishable from an English one. The
 * server has no browser to ask, so the first paint is the server's English either way; the mount
 * moves to the device's language once it is mounted.
 */
function deviceLanguage(): UiLanguage | null {
  const first = typeof navigator === 'undefined' ? undefined : navigator.languages[0];
  return uiLanguageOfTag(first);
}

/**
 * The market's formats in the reader's words: the language the mount follows names a date's month
 * and weekday (`F3-22`). Inside the language provider, because only it knows the active language.
 * Every provenance label's words and every disclosure line's are mounted here too, once: neither
 * has English of its own, and each throws without them (`F3-12`, `F8-20`). Built on each render of this mount, which a language change
 * causes, so every label redraws in the new language.
 */
function ReaderMarket({ children }: { children: ReactNode }) {
  const { locale, t } = useI18n();
  return (
    <MarketProvider language={locale}>
      <ProvenanceWordsProvider value={provenanceWords(t)}>
        <DisclosureWordsProvider value={disclosureWords(t)}>{children}</DisclosureWordsProvider>
      </ProvenanceWordsProvider>
    </MarketProvider>
  );
}

/**
 * Inside `DataProvider`, because the language the mount follows is the signed-in person's
 * (`F3-02`) and only the session knows who that is. The FOLLOW is `@heliogrid/i18n/react`'s; what
 * stays here is web's alone — `<html lang>` and `dir`, which the
 * server wrote for the source locale and which assistive technology reads on every switch.
 */
function SessionLanguage({
  runtime,
  device,
  children,
}: {
  runtime: I18nRuntime;
  device: UiLanguage | null;
  children: ReactNode;
}) {
  const { user, setInterfaceLanguage } = useSession();
  const onDocumentLanguage = useCallback(({ locale, meta }: LocaleChange) => {
    document.documentElement.lang = locale;
    document.documentElement.dir = meta.dir;
  }, []);
  return (
    <LanguageFollowsUser
      runtime={runtime}
      follow={user?.interfaceLanguage ?? null}
      device={device}
      onChosen={(next) => void setInterfaceLanguage(next)}
      onDocumentLanguage={onDocumentLanguage}
    >
      {children}
    </LanguageFollowsUser>
  );
}
