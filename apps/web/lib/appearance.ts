'use client';

/**
 * The appearance kept on this browser. `device` leaves `<html>` without `data-theme`, so the
 * stylesheet follows the system; `light` or `dark` sets it. `APPEARANCE_BOOT` applies the stored
 * choice before the first paint, so the page never flashes the wrong scheme.
 */
const KEY = 'hg.appearance';

export const APPEARANCE_BOOT = `try{var a=localStorage.getItem('${KEY}');if(a==='light'||a==='dark')document.documentElement.dataset.theme=a}catch(e){}`;
