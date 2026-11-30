'use client';
import { useEffect, useInsertionEffect, useRef } from 'react';
import {
  backFromPhone,
  inPhoneWebView,
  leaveAskFromPhone,
  unsentToPhone,
} from '../../../lib/web-view-host';

/**
 * Inside the phone app's web view, the system back comes to this page (a platform adapter): it runs
 * `onBack`, which closes the top thing open before it leaves. Outside the phone it does nothing.
 */
export function usePhoneBack(onBack: () => void): void {
  const back = () => onBack();
  const backNow = useRef(back);
  useInsertionEffect(() => {
    backNow.current = back;
  });
  useEffect(() => {
    if (!inPhoneWebView()) return;
    return backFromPhone(() => backNow.current());
  }, []);
}

/**
 * Inside the phone app's web view, the phone hears whether the studio holds unsent work, and holds
 * its swipe-back while it does: a swipe then comes here as `onLeaveAsk`, the page's own leave ask.
 */
export function usePhoneUnsent(unsent: boolean, onLeaveAsk: () => void): void {
  const ask = () => onLeaveAsk();
  const askNow = useRef(ask);
  useInsertionEffect(() => {
    askNow.current = ask;
  });
  useEffect(() => {
    if (inPhoneWebView()) unsentToPhone(unsent);
  }, [unsent]);
  useEffect(() => {
    if (!inPhoneWebView()) return;
    return leaveAskFromPhone(() => askNow.current());
  }, []);
}
