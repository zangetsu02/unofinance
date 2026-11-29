/** Same-site path to return to after sign-in, or "/". Browsers strip tabs/newlines, so "/\t/x" would become "//x". */
export function safeRedirect(input: unknown): string {
  return typeof input === 'string' && /^\/(?!\/)[^\\\s\p{Cc}]*$/u.test(input) ? input : '/'
}
