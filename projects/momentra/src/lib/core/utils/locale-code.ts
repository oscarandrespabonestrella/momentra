/** A locale code with hyphens, as BCP 47 wants them: `pt_BR` (Java, POSIX, many back ends) is `pt-BR`. */
export const hyphenated = (code: string): string => code.trim().replace(/_/g, '-');

/** `code` in a form `Intl` accepts, or `null` when it is empty or malformed (`Intl` throws a `RangeError` for those). */
export function intlLocaleCode(code: string): string | null {
  const tag = hyphenated(code);
  try {
    Intl.getCanonicalLocales(tag);
    return tag;
  } catch {
    return null;
  }
}
