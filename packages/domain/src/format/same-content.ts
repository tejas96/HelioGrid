/**
 * Two values hold the same content however they were built — object keys in any order, `undefined`
 * keys dropped. A settings draft compares itself with what is saved through this, so moving a field and
 * moving it back reads as unchanged; the design studio compares two steels the same way, one of them
 * read back from storage with its keys in another order.
 */
export function sameContent(a: unknown, b: unknown): boolean {
  return canonical(a) === canonical(b);
}

function canonical(value: unknown): string {
  return JSON.stringify(value, (_key, held: unknown) =>
    held !== null && typeof held === 'object' && !Array.isArray(held)
      ? Object.fromEntries(Object.entries(held).sort(([a], [b]) => a.localeCompare(b)))
      : held,
  );
}
