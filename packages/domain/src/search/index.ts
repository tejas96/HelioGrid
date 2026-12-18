/**
 * The global search (`F6-20`…`F6-25`): what a query asks and how results rank. Each module adds its
 * target to the server's one read when its slice begins.
 */

export type { SearchQuery } from './query';
export { searchQueryOf } from './query';
export type { SearchMatch } from './ranking';
export { rankSearchHits, SEARCH_MATCHES } from './ranking';
