/** Nonce-based CSP. Styles stay 'unsafe-inline' because the UI uses style attributes throughout. */
export function contentSecurityPolicy(nonce: string, isDev: boolean): string {
  return [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${isDev ? " 'unsafe-eval'" : ""}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' blob: data:",
    // Studio samples screen recordings from blob: URLs in a <video> element.
    "media-src 'self' blob:",
    "font-src 'self'",
    // Studio client uploads go to Vercel Blob, not only this origin.
    "connect-src 'self' https://vercel.com https://*.blob.vercel-storage.com",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join("; ");
}
