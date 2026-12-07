/**
 * Apps like Instagram, TikTok and Facebook open links in their own browser,
 * where the camera often doesn't start and Google refuses to sign people in.
 */
export function isInAppBrowser(ua: string): boolean {
  if (/musical_ly|Bytedance|TikTok|trill|Instagram|FBAN|FBAV|FB_IAB|Messenger|Snapchat|; wv\)/i.test(ua)) return true;
  return /iPhone|iPad|iPod/.test(ua) && !/Safari\//.test(ua);
}

/**
 * A link that opens `path` in Chrome on Android. Null on iPhone: Instagram there
 * ignores x-safari-https links (tried on a real phone), so people copy the link instead.
 */
export function chromeLink(ua: string, host: string, path: string): string | null {
  if (/iPhone|iPad|iPod/.test(ua)) return null;
  return `intent://${host}${path}#Intent;scheme=https;package=com.android.chrome;end`;
}
