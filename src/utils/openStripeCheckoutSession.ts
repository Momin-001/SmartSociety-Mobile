import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';
import { Platform } from 'react-native';

export type StripeCheckoutSessionResult =
  | { type: 'success'; url: string }
  | { type: 'cancel' };

/** Normalize smartsociety:///path vs smartsociety://path for prefix checks. */
function normalizeCustomSchemeUrl(url: string): string {
  return url.replace(/^([a-z][a-z0-9+.-]*):\/\/+/, '$1://');
}

function returnUrlMatches(incoming: string, returnUrl: string): boolean {
  return normalizeCustomSchemeUrl(incoming).startsWith(normalizeCustomSchemeUrl(returnUrl));
}

/**
 * Opens Stripe Checkout and resolves when the app receives the post-payment deep link.
 *
 * On Android, `WebBrowser.openAuthSessionAsync` uses a JS polyfill that races AppState vs
 * Linking; AppState often wins first and you never get a proper "success" return. This
 * uses an explicit Linking listener + Custom Tabs instead.
 */
export async function openStripeCheckoutSessionAsync(
  checkoutUrl: string,
  returnUrl: string
): Promise<StripeCheckoutSessionResult> {
  // Try auth session first on all platforms. It auto-closes the browser when redirect matches.
  const authResult = await WebBrowser.openAuthSessionAsync(checkoutUrl, returnUrl);
  if (authResult.type === 'success' && authResult.url) {
    return { type: 'success', url: authResult.url };
  }
  if (Platform.OS === 'ios') {
    return { type: 'cancel' };
  }

  // Android fallback: explicit Linking listener + Custom Tabs.
  return await new Promise<StripeCheckoutSessionResult>((resolve) => {
    let settled = false;
    const sub = Linking.addEventListener('url', ({ url }) => {
      if (settled || !returnUrlMatches(url, returnUrl)) return;
      settled = true;
      sub.remove();
      WebBrowser.dismissBrowser().catch(() => {});
      resolve({ type: 'success', url });
    });

    WebBrowser.openBrowserAsync(checkoutUrl)
      .then((opened) => {
        if (settled) return;
        if (opened.type !== 'opened') {
          settled = true;
          sub.remove();
          resolve({ type: 'cancel' });
        }
      })
      .catch(() => {
        if (settled) return;
        settled = true;
        sub.remove();
        resolve({ type: 'cancel' });
      });
  });
}
