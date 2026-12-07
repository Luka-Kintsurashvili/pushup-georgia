/**
 * Apps like Instagram, TikTok and Facebook open links in their own browser,
 * where the camera often doesn't start and Google refuses to sign people in.
 */
export function isInAppBrowser(ua: string): boolean {
  if (/musical_ly|Bytedance|TikTok|trill|Instagram|FBAN|FBAV|FB_IAB|Messenger|Snapchat|; wv\)/i.test(ua)) return true;
  return /iPhone|iPad|iPod/.test(ua) && !/Safari\//.test(ua);
}

/** A link that asks the phone to open `path` in its real browser. */
export function externalBrowserLink(ua: string, host: string, path: string): { href: string; browser: string } {
  if (/iPhone|iPad|iPod/.test(ua)) return { href: `x-safari-https://${host}${path}`, browser: "Safari" };
  return { href: `intent://${host}${path}#Intent;scheme=https;package=com.android.chrome;end`, browser: "Chrome" };
}
