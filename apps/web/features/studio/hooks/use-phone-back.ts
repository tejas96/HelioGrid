'use client';
import { useEffect, useInsertionEffect, useRef } from 'react';
import { backFromPhone, inPhoneWebView } from '../../../lib/web-view-host';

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
