import { createServerFn } from '@tanstack/react-start';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';

// Which external services are really configured (true/false only, never values). Admins only.
export const integrationStatus = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data: isAdmin, error } = await context.supabase.rpc('has_role', { _user_id: context.userId, _role: 'admin' });
    if (error || isAdmin !== true) throw new Error('Accès réservé à l’administration.');
    const { assertGlobalAdmin } = await import('./adminScope');
    await assertGlobalAdmin(context.supabase as never, context.userId);
    const has = (...names: string[]) => names.every(n => Boolean(process.env[n]));
    const { publicUrlError } = await import('./publicUrl');
    const { PARTNERS } = await import('./connectors');
    const { cinetpayConfig, cinetpayHealth } = await import('./cinetpay.server');
    const { cinetpayV1Config } = await import('./cinetpayV1');
    const sandbox = process.env['CINETPAY_ENVIRONMENT'] === 'sandbox';
    const rows: { id: string; label: string; ready: boolean; needs: string }[] = [
      { id: 'ai', label: 'Assistant IA et lecture des pièces', ready: has('LOVABLE_API_KEY'), needs: 'Clé IA de la plateforme' },
      { id: 'wa', label: 'WhatsApp Business (messages)', ready: has('LOVABLE_API_KEY', 'WHATSAPP_API_KEY') || has('WHATSAPP_APP_SECRET', 'WHATSAPP_VERIFY_TOKEN', 'WHATSAPP_ACCESS_TOKEN', 'WHATSAPP_PHONE_NUMBER_ID'), needs: 'Connexion WhatsApp Business (Connecteurs) ou secrets Meta' },
      { id: 'wa_otp', label: 'Codes WhatsApp (connexion)', ready: (has('LOVABLE_API_KEY', 'WHATSAPP_API_KEY') || has('WHATSAPP_ACCESS_TOKEN', 'WHATSAPP_PHONE_NUMBER_ID')) && has('WHATSAPP_AUTH_TEMPLATE_NAME'), needs: 'Modèle d’authentification approuvé par Meta' },
      { id: 'pay', label: 'Paiements JoonaPay', ready: has('JOONAPAY_BASE_URL', 'JOONAPAY_CLIENT_KEY', 'JOONAPAY_SECRET_KEY', 'JOONAPAY_WEBHOOK_SECRET'), needs: 'Clés JoonaPay et secret de confirmation des paiements (JOONAPAY_WEBHOOK_SECRET)' },
      { id: 'cinetpay', label: sandbox ? 'CinetPay v1 — essais sandbox' : 'Paiements CinetPay', ready: sandbox ? cinetpayV1Config(process.env) !== null : cinetpayConfig() !== null, needs: sandbox ? 'Clé et mot de passe API sandbox, adresse HTTPS et clé du relais' : 'Clé API, identifiant du site et clé secrète du compte marchand CinetPay' },
      { id: 'maps', label: 'Plan de localisation (Google Maps)', ready: has('GOOGLE_MAPS_API_KEY'), needs: 'Clé Google Maps' },
      { id: 'track', label: 'QR codes de suivi des documents', ready: has('TRACKING_SECRET'), needs: 'Secret de suivi' },
      { id: 'url', label: 'Adresse publique des liens envoyés', ready: !publicUrlError(process.env['SANKOFA_PUBLIC_URL']), needs: 'SANKOFA_PUBLIC_URL (adresse publiée)' },
      ...PARTNERS.map(p => ({ id: p.id, label: `${p.name} (API officielle)`, ready: Boolean(process.env[p.envBase] && process.env[p.envKey]), needs: 'Convention signée et accès API' })),
    ];
    // Vrai test de connexion JoonaPay (GET /misc) : 200 = clés et adresse IP autorisées ; aucune valeur de clé renvoyée.
    const { joonapayHealth } = await import('./joonapay.server');
    const live = await joonapayHealth();
    const why = live.status === 403 ? 'Clé valide mais adresse IP du serveur non autorisée sur la clé JoonaPay' : live.status === 401 ? (/sandbox/i.test(process.env['JOONAPAY_BASE_URL'] ?? '') ? 'Clés JoonaPay refusées sur l’adresse d’essai (sandbox) : vérifie que ce sont des clés d’essai, sinon mets l’adresse de production' : 'Clés JoonaPay refusées (à recréer dans l’espace développeur)') : live.status === 0 ? 'Clés JoonaPay manquantes' : `JoonaPay ne répond pas (code ${live.status})`;
    rows.splice(rows.findIndex(r => r.id === 'pay') + 1, 0, { id: 'pay_live', label: 'Connexion JoonaPay testée', ready: live.ok, needs: live.requestId ? `${why} — référence ${live.requestId}` : why });
    // Vrai test des clés CinetPay (lecture d'une transaction inexistante) ; un paiement réel reste à faire avant d'allumer.
    const { cinetpayV1Health, cinetpayV1HealthMessage } = await import('./cinetpayV1.server');
    const cp = sandbox ? await cinetpayV1Health() : await cinetpayHealth();
    const cpWhy = sandbox ? cinetpayV1HealthMessage(cp.code) : cp.code === 'MISSING' ? 'Clés CinetPay manquantes' : cp.code === 'NO_ANSWER' ? 'CinetPay ne répond pas' : cp.ok ? `Clés acceptées par CinetPay (code ${cp.code}) — faire un vrai paiement d’essai avant d’allumer` : `Clés CinetPay refusées (code ${cp.code}) : recopier la clé API et l’identifiant du site`;
    rows.splice(rows.findIndex(r => r.id === 'cinetpay') + 1, 0, { id: 'cinetpay_live', label: 'Connexion CinetPay testée', ready: cp.ok, needs: cpWhy });
    return rows;
  });

// Wave Business setup: only says whether each secret is present (never its value). Global admins only.
export const waveSetupStatus = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data: isAdmin, error } = await context.supabase.rpc('has_role', { _user_id: context.userId, _role: 'admin' });
    if (error || isAdmin !== true) throw new Error('Accès réservé à l’administration.');
    const { assertGlobalAdmin } = await import('./adminScope');
    await assertGlobalAdmin(context.supabase as never, context.userId);
    return { apiKey: Boolean(process.env['UDC_WAVE_BUSINESS_PAYMENTS_API_KEY']?.trim() || process.env['WAVE_API_KEY']?.trim()), webhookSecret: Boolean(process.env['WAVE_WEBHOOK_SECRET']?.trim()) };
  });
