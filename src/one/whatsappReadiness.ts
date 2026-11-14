// Browser-safe WhatsApp Business readiness rules. "Connected" is decided only from real Meta answers,
// never from the mere presence of configuration values.

export const WA_SECRET_NAMES = ['WHATSAPP_APP_SECRET', 'WHATSAPP_VERIFY_TOKEN', 'WHATSAPP_ACCESS_TOKEN', 'WHATSAPP_PHONE_NUMBER_ID', 'WHATSAPP_PUBLIC_NUMBER', 'WHATSAPP_AUTH_TEMPLATE_NAME', 'WABA_ID', 'WHATSAPP_API_KEY'] as const;
/** Meta-only names: not needed when the Lovable WhatsApp Business connection is used. */
const META_ONLY: readonly WaSecretName[] = ['WHATSAPP_APP_SECRET', 'WHATSAPP_VERIFY_TOKEN', 'WHATSAPP_ACCESS_TOKEN', 'WHATSAPP_PHONE_NUMBER_ID', 'WABA_ID'];
/** "gateway" = Lovable WhatsApp Business connection; "meta" = direct Meta secrets; null = nothing configured. */
export type WaMode = 'gateway' | 'meta' | null;
export type WaSecretName = (typeof WA_SECRET_NAMES)[number];
/** Secrets without which nothing can be received or sent. */
export const WA_REQUIRED_SECRETS: readonly WaSecretName[] = ['WHATSAPP_APP_SECRET', 'WHATSAPP_VERIFY_TOKEN', 'WHATSAPP_ACCESS_TOKEN', 'WHATSAPP_PHONE_NUMBER_ID'];

export type WaFacts = {
  mode: WaMode;
  secrets: Record<WaSecretName, boolean>;
  /** GET /{phone-number-id} answer; null when not tried (missing secrets). */
  phone: null | { ok: false; code: string } | { ok: true; displayNumber: string; verifiedName: string; platformType: string; status: string; codeVerification: string; quality: string; nameStatus: string; onBusinessApp?: boolean };
  /** GET /{waba}/subscribed_apps; null when WABA_ID is missing or the phone check failed. */
  subscribedApps: null | { ok: false; code: string } | { ok: true; count: number };
  /** GET /{waba}/message_templates; null when not tried. */
  templates: null | { ok: false; code: string } | { ok: true; list: { name: string; status: string; language: string }[] };
  /** Our own webhook answered the Meta subscription challenge. */
  webhookChallenge: null | { ok: boolean; code: string };
  /** Last signed delivery from Meta stored in the inbox (ISO), if any. */
  lastDeliveryAt: string | null;
  lastReplyAt: string | null;
  authTemplateName: string;
  alertTemplateNames: string[];
};

export type WaCheckState = 'ok' | 'missing' | 'error' | 'waiting';
export type WaCheck = { id: string; label: string; state: WaCheckState; detail: string; action?: string };

const approved = (f: WaFacts, name: string) => f.templates?.ok ? f.templates.list.some(t => t.name === name && t.status === 'APPROVED') : false;

/** The number answers on Cloud API with a valid token: the only condition for showing the real wa.me entry. */
export function waConnected(f: Pick<WaFacts, 'mode' | 'secrets' | 'phone'>): boolean {
  const p = f.phone;
  if (!p?.ok || !(p.status === '' || p.status === 'CONNECTED')) return false;
  // Lovable connection: the number answered through the connection itself, on the Cloud API or shared with the Business phone app.
  if (f.mode === 'gateway') return f.secrets.WHATSAPP_API_KEY && (p.platformType === 'CLOUD_API' || p.onBusinessApp === true);
  return f.mode === 'meta' && WA_REQUIRED_SECRETS.every(n => f.secrets[n]) && p.platformType === 'CLOUD_API';
}

/** Checklist when the Lovable WhatsApp Business connection is used: no Meta key, token, PIN or webhook to copy. */
function gatewayChecklist(f: WaFacts): WaCheck[] {
  const p = f.phone;
  const checks: WaCheck[] = [{ id: 'secrets', label: 'Connexion WhatsApp Business liée', state: 'ok', detail: 'Connexion gérée par Lovable (aucune clé Meta à copier).' }];
  checks.push(!p ? { id: 'token', label: 'Numéro joignable par la connexion', state: 'waiting', detail: 'Test impossible pour le moment.' }
    : !p.ok ? { id: 'token', label: 'Numéro joignable par la connexion', state: 'error', detail: `Réponse refusée (${p.code}).`, action: 'Reconnecter WhatsApp Business dans Connecteurs, puis relancer le test.' }
    : waConnected(f) ? { id: 'token', label: 'Numéro joignable par la connexion', state: 'ok', detail: `Numéro ${p.displayNumber}${p.verifiedName ? ` · ${p.verifiedName}` : ''}${p.onBusinessApp ? ' · aussi sur l’application WhatsApp Business' : ''}` }
    : { id: 'token', label: 'Numéro joignable par la connexion', state: 'error', detail: `Plateforme ${p.platformType || 'inconnue'} · état ${p.status || 'inconnu'}`, action: 'Terminer la connexion du numéro dans Connecteurs → WhatsApp Business.' });
  checks.push(p?.ok && p.nameStatus && p.nameStatus !== 'APPROVED' && p.nameStatus !== 'AVAILABLE_WITHOUT_REVIEW'
    ? { id: 'name', label: 'Nom d’affichage validé', state: 'waiting', detail: `Revue Meta : ${p.nameStatus}. Envois limités pendant la revue.` }
    : { id: 'name', label: 'Nom d’affichage validé', state: p?.ok ? 'ok' : 'waiting', detail: p?.ok ? 'Validé ou sans revue.' : 'Dépend du test précédent.' });
  checks.push(f.lastDeliveryAt ? { id: 'deliveries', label: 'Messages reçus dans Sankofa One', state: 'ok', detail: `Dernière réception : ${f.lastDeliveryAt.slice(0, 16).replace('T', ' ')} UTC` }
    : { id: 'deliveries', label: 'Messages reçus dans Sankofa One', state: 'waiting', detail: 'Aucune réception enregistrée.', action: 'Connecteurs → WhatsApp Business → Messages entrants : choisir le projet Sankofa One, publier, puis écrire « bonjour » au numéro.' });
  return [...checks, ...templateChecks(f)];
}

function templateChecks(f: WaFacts): WaCheck[] {
  const checks: WaCheck[] = [];
  const tplState = (name: string): WaCheckState => !name ? 'missing' : !f.templates ? 'waiting' : !f.templates.ok ? 'error' : approved(f, name) ? 'ok' : 'waiting';
  const auth = tplState(f.authTemplateName);
  checks.push({ id: 'tpl_auth', label: 'Modèle de code de connexion approuvé', state: auth, detail: !f.authTemplateName ? 'WHATSAPP_AUTH_TEMPLATE_NAME absent.' : auth === 'ok' ? `« ${f.authTemplateName} » approuvé.` : f.templates && !f.templates.ok ? `Lecture des modèles refusée (${f.templates.code}).` : `« ${f.authTemplateName} » pas encore approuvé.`, ...(auth === 'ok' ? {} : { action: 'Créer un modèle AUTHENTICATION dans WhatsApp Manager (validation jusqu’à 48 h).' }) });
  const okAlerts = f.alertTemplateNames.filter(n => tplState(n) === 'ok').length;
  checks.push({ id: 'tpl_alerts', label: 'Modèles d’alertes approuvés', state: okAlerts === f.alertTemplateNames.length && okAlerts > 0 ? 'ok' : f.templates?.ok === false ? 'error' : 'waiting', detail: `${okAlerts} / ${f.alertTemplateNames.length} approuvés.`, ...(okAlerts === f.alertTemplateNames.length ? {} : { action: 'Créer les modèles UTILITY « sankofa_…_v1 » listés dans Sécurité WhatsApp.' }) });
  return checks;
}

export function waChecklist(f: WaFacts): WaCheck[] {
  if (f.mode === 'gateway') return gatewayChecklist(f);
  const missing = WA_SECRET_NAMES.filter(n => !f.secrets[n] && n !== 'WABA_ID' && n !== 'WHATSAPP_API_KEY');
  const checks: WaCheck[] = [];
  checks.push(missing.length
    ? { id: 'secrets', label: 'Clés Meta enregistrées', state: 'missing', detail: `Manquantes : ${missing.join(', ')}`, action: 'Ajouter ces noms dans Paramètres du projet → Secrets (valeurs copiées depuis Meta).' }
    : { id: 'secrets', label: 'Clés Meta enregistrées', state: 'ok', detail: 'Toutes présentes (valeurs jamais affichées).' });
  const p = f.phone;
  checks.push(!p ? { id: 'token', label: 'Jeton Meta accepté', state: 'waiting', detail: 'Test impossible sans le jeton et l’identifiant du numéro.' }
    : !p.ok ? { id: 'token', label: 'Jeton Meta accepté', state: 'error', detail: `Meta refuse l’accès (${p.code}).`, action: 'Créer un jeton permanent « utilisateur système » avec whatsapp_business_messaging et whatsapp_business_management, puis remplacer WHATSAPP_ACCESS_TOKEN.' }
    : { id: 'token', label: 'Jeton Meta accepté', state: 'ok', detail: `Numéro ${p.displayNumber}${p.verifiedName ? ` · ${p.verifiedName}` : ''}` });
  checks.push(!p?.ok ? { id: 'number', label: 'Numéro enregistré sur la Cloud API', state: 'waiting', detail: 'Dépend du test précédent.' }
    : waConnected(f) ? { id: 'number', label: 'Numéro enregistré sur la Cloud API', state: 'ok', detail: `État ${p.status || 'CONNECTED'} · qualité ${p.quality || 'inconnue'}` }
    : { id: 'number', label: 'Numéro enregistré sur la Cloud API', state: 'error', detail: `Plateforme ${p.platformType || 'inconnue'} · état ${p.status || 'inconnu'}`, action: 'Dans WhatsApp Manager, terminer l’ajout du numéro (code reçu par le numéro) et son enregistrement avec un PIN à 6 chiffres.' });
  checks.push(p?.ok && p.nameStatus && p.nameStatus !== 'APPROVED' && p.nameStatus !== 'AVAILABLE_WITHOUT_REVIEW'
    ? { id: 'name', label: 'Nom d’affichage validé', state: 'waiting', detail: `Revue Meta : ${p.nameStatus}. Envois limités pendant la revue.` }
    : { id: 'name', label: 'Nom d’affichage validé', state: p?.ok ? 'ok' : 'waiting', detail: p?.ok ? 'Validé ou sans revue.' : 'Dépend du jeton.' });
  checks.push(!f.secrets.WABA_ID ? { id: 'subscription', label: 'Application abonnée au compte WhatsApp', state: 'missing', detail: 'WABA_ID absent : vérification impossible.', action: 'Ajouter WABA_ID (identifiant du compte WhatsApp Business) dans les Secrets.' }
    : !f.subscribedApps ? { id: 'subscription', label: 'Application abonnée au compte WhatsApp', state: 'waiting', detail: 'Dépend du jeton.' }
    : !f.subscribedApps.ok ? { id: 'subscription', label: 'Application abonnée au compte WhatsApp', state: 'error', detail: `Lecture refusée (${f.subscribedApps.code}).` }
    : f.subscribedApps.count > 0 ? { id: 'subscription', label: 'Application abonnée au compte WhatsApp', state: 'ok', detail: `${f.subscribedApps.count} application(s) abonnée(s).` }
    : { id: 'subscription', label: 'Application abonnée au compte WhatsApp', state: 'error', detail: 'Aucune application abonnée.', action: 'Dans Meta → WhatsApp → Configuration, abonner l’application au compte WhatsApp Business.' });
  const wc = f.webhookChallenge;
  checks.push(!wc ? { id: 'webhook', label: 'Adresse de réception joignable', state: 'waiting', detail: 'WHATSAPP_VERIFY_TOKEN absent.' }
    : wc.ok ? { id: 'webhook', label: 'Adresse de réception joignable', state: 'ok', detail: 'Le site publié répond correctement au contrôle Meta.' }
    : { id: 'webhook', label: 'Adresse de réception joignable', state: 'error', detail: `Réponse inattendue (${wc.code}).`, action: 'Publier le site, puis relancer le test.' });
  checks.push(f.lastDeliveryAt ? { id: 'deliveries', label: 'Messages reçus de Meta (champ « messages »)', state: 'ok', detail: `Dernière réception : ${f.lastDeliveryAt.slice(0, 16).replace('T', ' ')} UTC` }
    : { id: 'deliveries', label: 'Messages reçus de Meta (champ « messages »)', state: 'waiting', detail: 'Aucune réception enregistrée.', action: 'Dans Meta → Webhooks, coller l’adresse et le jeton de vérification, s’abonner au champ « messages », puis écrire « bonjour » au numéro.' });
  checks.push(...templateChecks(f));
  return checks;
}

/** Digits for wa.me links (E.164 without +), or '' when unusable. */
export function waMeDigits(raw: string): string {
  const d = (raw ?? '').replace(/\D/g, '');
  return /^[1-9]\d{7,14}$/.test(d) ? d : '';
}

export const WA_WINDOW_MS = 24 * 3600 * 1000;
/** Free-form messages are allowed only within 24 h of the customer's last message. */
export const insideServiceWindow = (lastInboundAt: string | null | undefined, now = Date.now()) =>
  Boolean(lastInboundAt) && now - Date.parse(lastInboundAt!) >= 0 && now - Date.parse(lastInboundAt!) < WA_WINDOW_MS;
