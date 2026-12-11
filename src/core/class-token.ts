/**
 * Turns a token of a style scheme, or the name of a text role, into a class
 * name: every character but letters, digits, `_` and `-` is dropped, and a
 * result that no class selector can start with (a digit, or `-` followed by a
 * digit or by nothing) gets a `_` in front.
 *
 * The chart builds the classes of marked elements and of links with this
 * function. CSS written for such tokens (`StyleScheme.palette`, the rules of
 * a node plug-in) has to build its selectors with it too, so that the two
 * agree.
 */
export function toClassToken(token: string): string {
  const len = token.length;
  if (len === 0) return '';
  // Fast path: already a valid CSS class token starting with [a-zA-Z_]
  const c0 = token.charCodeAt(0);
  if (
    (c0 >= 97 && c0 <= 122) ||
    (c0 >= 65 && c0 <= 90) ||
    c0 === 95
  ) {
    let allValid = true;
    for (let i = 1; i < len; i++) {
      const c = token.charCodeAt(i);
      if (
        !(
          (c >= 97 && c <= 122) ||
          (c >= 65 && c <= 90) ||
          (c >= 48 && c <= 57) ||
          c === 45 ||
          c === 95
        )
      ) {
        allValid = false;
        break;
      }
    }
    if (allValid) return token;
  }
  const clean = token.replace(/[^a-zA-Z0-9_-]/g, '');
  return /^(\d|-\d|-$)/.test(clean) ? `_${clean}` : clean;
}
