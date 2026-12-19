/**
 * The wordmark's three tones. `default` = near-black with iridescent "linea" · `onDark` =
 * white + iridescent · `mono` = flat, for print and one-colour contexts.
 */
type WordmarkTone = 'default' | 'onDark' | 'mono';

export interface WordmarkProps {
  /** Rendered type size in px/dp. Default 22. */
  size?: number;
  /** default = near-black with iridescent "linea" · onDark = white + iridescent · mono = flat. */
  tone?: WordmarkTone;
}
