import { readAttribution } from '../../config/commerceApi';

const KEY = 'vdf:attribution';

/** Only the referring site, never its path or query string (may hold personal data). */
function safeOrigin(url: string): string {
  try {
    return new URL(url).origin;
  } catch {
    return '';
  }
}

/** Keeps the landing attribution (utm_*, referrer) for the session: the order happens pages later. */
export function rememberAttribution(): void {
  try {
    if (window.sessionStorage.getItem(KEY)) return;
    const external =
      document.referrer && !document.referrer.startsWith(window.location.origin)
        ? safeOrigin(document.referrer)
        : '';
    const attribution = readAttribution(window.location.search, external);
    if (attribution) window.sessionStorage.setItem(KEY, JSON.stringify(attribution));
  } catch {
    // storage unavailable: attribution is optional
  }
}

export function storedAttribution(): Record<string, string> | undefined {
  try {
    const raw = window.sessionStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as Record<string, string>) : undefined;
  } catch {
    return undefined;
  }
}
