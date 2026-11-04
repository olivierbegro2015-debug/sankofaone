import type { CapacitorConfig } from '@capacitor/cli';

// SSR stays hosted: mobile shells load the same authenticated HTTPS application.
const appUrl = process.env['SANKOFA_MOBILE_URL'] ?? 'https://pixel-perfect-snapshot-6055.lovable.app';
const parsed = new URL(appUrl);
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