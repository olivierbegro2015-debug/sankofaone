import type { CapacitorConfig } from '@capacitor/cli';

// SSR stays hosted: mobile shells load the same authenticated HTTPS application.
// No default: the published HTTPS address must be given explicitly (never a preview or another project).
const appUrl = process.env['SANKOFA_MOBILE_URL'];
if (!appUrl) throw new Error('Set SANKOFA_MOBILE_URL to the published HTTPS address of Sankofa One before running Capacitor.');
const parsed = new URL(appUrl);
if (/lovableproject|id-preview--|preview--/.test(parsed.hostname)) throw new Error('SANKOFA_MOBILE_URL must not be a preview address.');
// V6.2 : the stores' apps only ever load the primary public address.
const MOBILE_HOSTS = ['www.sankofaone.com'];
if (!MOBILE_HOSTS.includes(parsed.hostname)) throw new Error(`SANKOFA_MOBILE_URL must be one of: ${MOBILE_HOSTS.join(', ')}.`);
if (parsed.protocol !== 'https:' || parsed.username || parsed.password) {
  throw new Error('SANKOFA_MOBILE_URL must be an HTTPS application URL without credentials.');
}

const config: CapacitorConfig = {
  appId: 'com.sankofaone.app',
  appName: 'Sankofa One',
  webDir: 'mobile/web',
  server: { url: parsed.origin, cleartext: false },
  android: { allowMixedContent: false },
  ios: { contentInset: 'automatic', allowsLinkPreview: false },
};
export default config;