import {supabase, SUPABASE_KEY, SUPABASE_URL} from './supabase';

export type SocialProvider = 'google';

/** Hosted Telegram page (web/telegram-login). Empty = Telegram button hidden. */
export const TELEGRAM_LOGIN_URL: string = (import.meta.env.VITE_TELEGRAM_LOGIN_URL as string | undefined) || '';

/** The app's own origin. Add it to Supabase → Auth → URL Configuration → Redirect URLs. */
export const appOrigin = () => `${window.location.origin}/`;

const isTauri = () => typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;

/**
 * Desktop app: the system browser is used (Google blocks embedded windows). A one-shot
 * local server in Rust (src-tauri/src/oauth.rs) catches the redirect on 127.0.0.1.
 */
const viaSystemBrowser = async (open: (redirectTo: string) => Promise<string>) => {
  const {invoke} = await import('@tauri-apps/api/core');
  const {openUrl} = await import('@tauri-apps/plugin-opener');
  const port = await invoke<number>('oauth_start');
  const redirectTo = `http://127.0.0.1:${port}/`;
  let target: string;
  try { target = await open(redirectTo); } catch (e) { await invoke('oauth_cancel'); throw e; }
  await openUrl(target);
  const path = await invoke<string>('oauth_wait');
  return new URL(path, redirectTo).searchParams;
};

const LABEL: Record<SocialProvider, string> = {google: 'Google'};

/** Which providers are switched on in Supabase (null = could not check, so just try). */
export const fetchEnabledProviders = async (): Promise<Record<string, boolean> | null> => {
  try {
    const r = await fetch(`${SUPABASE_URL}/auth/v1/settings`, {headers: {apikey: SUPABASE_KEY}});
    if (!r.ok) return null;
    const j = (await r.json()) as {external?: Record<string, boolean>};
    return j.external ?? null;
  } catch { return null; }
};

const assertEnabled = async (provider: SocialProvider) => {
  const on = await fetchEnabledProviders();
  if (on && on[provider] === false) {
    throw new Error(`${LABEL[provider]} sign-in is not turned on yet. In Supabase open Authentication → Providers → ${LABEL[provider]}, enable it and paste the Client ID and Secret.`);
  }
};

export const signInWithProvider = async (provider: SocialProvider) => {
  await assertEnabled(provider);
  if (!isTauri()) {
    const {error} = await supabase.auth.signInWithOAuth({provider, options: {redirectTo: appOrigin()}});
    if (error) throw error;
    return;
  }
  const q = await viaSystemBrowser(async redirectTo => {
    const {data, error} = await supabase.auth.signInWithOAuth({provider, options: {redirectTo, skipBrowserRedirect: true}});
    if (error || !data?.url) throw error ?? new Error('Could not start sign-in.');
    return data.url;
  });
  const fail = q.get('error_description') || q.get('error');
  if (fail) throw new Error(fail);
  const code = q.get('code');
  if (!code) throw new Error('Sign-in was cancelled.');
  const {error} = await supabase.auth.exchangeCodeForSession(code);
  if (error) throw error;
};

export const signInWithTelegram = async () => {
  if (!TELEGRAM_LOGIN_URL) throw new Error('Telegram login is not set up yet.');
  const sep = TELEGRAM_LOGIN_URL.includes('?') ? '&' : '?';
  if (!isTauri()) {
    window.location.href = `${TELEGRAM_LOGIN_URL}${sep}redirect=${encodeURIComponent(appOrigin())}`;
    return;
  }
  const q = await viaSystemBrowser(async redirectTo => `${TELEGRAM_LOGIN_URL}${sep}redirect=${encodeURIComponent(redirectTo)}`);
  const hash = q.get('tg_token_hash');
  if (!hash) throw new Error('Telegram sign-in was cancelled.');
  const {error} = await supabase.auth.verifyOtp({token_hash: hash, type: 'magiclink'});
  if (error) throw error;
};

/** Finishes a Telegram sign-in when the hosted page sends the user back with ?tg_token_hash=. */
export const completeTelegramSignIn = async () => {
  const q = new URLSearchParams(window.location.search);
  const hash = q.get('tg_token_hash');
  if (!hash) return;
  window.history.replaceState({}, '', window.location.pathname + window.location.hash);
  await supabase.auth.verifyOtp({token_hash: hash, type: 'magiclink'});
};
