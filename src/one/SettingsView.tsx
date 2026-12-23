import { useEffect, useState } from 'react';
import { defaultCompanyForm, formName, nationalFormOptions } from './countryForms';
import { PasskeyCard } from './Passkey';
import { ArrowRight, Building2, CheckCircle2, CircleUserRound, Download, FileLock2, Link2, LockKeyhole, LogOut, Search, ShieldAlert, ShieldCheck, WifiOff } from 'lucide-react';
import { request } from './api';
import type { AuditItem, Business, Connector, Session } from './types';
import './auxiliary.css';
import { countryName } from './countries';
import { WhatsAppSecurityCard } from './WhatsAppSecurity';
import { MyDataPanel } from './MyData';
import { L, appLocale } from './appI18n';
import { SlideRow } from './SlideRow';
import { Button } from '@/components/ui/button';
import { ConnectedApps } from './ConnectedApps';
import { WhatsAppAlertsCard } from './WhatsAppAlertsCard';
import { WhatsAppLinkCard } from './WhatsAppLinkCard';
import { EmailAlertsCard } from './email/EmailAlertsCard';
import { RecoveryPrefCard } from './RecoveryPrefCard';
import { STRUCTURE_CODES, structureOffered } from './legalStructures';
import { AdvisorAccess } from './AdvisorAccess';
import { CashierAccess } from './CashierAccess';
import { OfflineCenter } from './OfflineCenter';
import { DataSaverToggle } from './DataSaverToggle';
import { Pager, usePaged } from './Pager';
import { CountrySearchSelect } from './CountrySearchSelect';
import { userErrorText } from './userError';
import './uxLotETerms';
import { InstallAppCard } from './InstallAppCard';

type SettingsProps = { session: Session; business: Business; connectors: Connector[]; onBusinessCreated: (id: string) => void; onLogout: () => void };

export function SettingsView({ session, business, connectors, onBusinessCreated, onLogout }: SettingsProps) {
  const [tab, setTab] = useState<'account' | 'data' | 'offline' | 'businesses' | 'connectors'>('account');
  useEffect(() => {
    const open = () => { try { sessionStorage.removeItem('one-settings-tab'); } catch { /* ignore */ } setTab('offline'); };
    try { if (sessionStorage.getItem('one-settings-tab') === 'offline') open(); } catch { /* ignore */ }
    addEventListener('one:open-offline', open); return () => removeEventListener('one:open-offline', open);
  }, []);
  const [name, setName] = useState('');
  const [legalForm, setLegalForm] = useState('SARLU');
  const [activity, setActivity] = useState('');
  const [city, setCity] = useState('Abidjan');
  const [country, setCountry] = useState('CI');
  useEffect(() => { const n = nationalFormOptions(country); if (n ? !n.some(o => o.code === legalForm) : !['EI', 'SARLU', 'SARL', 'SASU', 'SAS', 'SA', ...STRUCTURE_CODES].includes(legalForm)) setLegalForm(defaultCompanyForm(country)); }, [country]); // eslint-disable-line react-hooks/exhaustive-deps
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [exporting, setExporting] = useState(false);
  async function exportDossier() {
    setExporting(true); setError('');
    try {
      const manifest = await request(`/v2/businesses/${business.id}/export`);
      const url = URL.createObjectURL(new Blob([JSON.stringify(manifest, null, 2)], { type: 'application/json' }));
      const a = document.createElement('a'); a.href = url; a.download = `sankofa-${business.id}.json`; a.click(); URL.revokeObjectURL(url);
    } catch (e) { setError(userErrorText(e, L('Export impossible. Réessaie.'))); }
    finally { setExporting(false); }
  }

  async function createBusiness(event: React.FormEvent) {
    event.preventDefault(); setError(''); setSuccess(''); setBusy(true);
    try {
      const created = await request<Business>('/v2/businesses', { method: 'POST', body: JSON.stringify({ name: name.trim(), legalForm, country, activity: activity.trim(), city: city.trim() }) });
      setName(''); setActivity(''); setSuccess(L('Le profil entreprise a été créé. Il reste à constituer et vérifier les justificatifs officiels.'));
      onBusinessCreated(created.id);
    } catch (failure) { setError(userErrorText(failure, L("La création du profil a échoué."))); }
    finally { setBusy(false); }
  }

  return <section className="aux-settings">{error && tab === 'account' && <p role="alert" className="one-error">{error}</p>}<div className="aux-heading"><div><span className="aux-eyebrow">ONE ID · {L('PARAMÈTRES')}</span><h2>{L("Ton compte et tes entreprises")}</h2><p>{L("Un compte unique, des accès adaptés à chaque entreprise.")}</p></div></div>
    <SlideRow><div className="aux-settings-tabs" role="tablist" aria-label={L("Paramètres")}>{([{ id: 'account', label: 'Mon compte', icon: CircleUserRound }, { id: 'data', label: 'Mes données', icon: FileLock2 }, { id: 'offline', label: 'Hors connexion', icon: WifiOff }, { id: 'businesses', label: 'Entreprises', icon: Building2 }, { id: 'connectors', label: 'Intégrations', icon: Link2 }] as const).map(item => <button key={item.id} role="tab" id={`settings-tab-${item.id}`} aria-selected={tab === item.id} aria-controls={`settings-panel-${item.id}`} onClick={() => { setTab(item.id); setError(''); setSuccess(''); }} className={tab === item.id ? 'is-active' : ''}><item.icon size={17} />{L(item.label)}</button>)}</div></SlideRow>
    {tab === 'account' && <div role="tabpanel" id="settings-panel-account" aria-labelledby="settings-tab-account" className="aux-settings-grid"><div className="aux-panel aux-padded"><div className="aux-section-title"><CircleUserRound size={20} /><h3>{L("Identité du compte")}</h3></div><div className="aux-profile"><span className="aux-avatar">{session.user.name.split(' ').map(value => value[0]).slice(0, 2).join('')}</span><div><h3>{session.user.name}</h3><p>{session.user.email}</p></div></div><dl className="aux-definition-list"><div><dt>{L("Identifiant ONE ID")}</dt><dd><code>{session.user.id}</code></dd></div><div><dt>{L("Entreprise active")}</dt><dd>{business.name}</dd></div><div><dt>{L("Ton rôle")}</dt><dd>{business.role === 'OWNER' ? L("Dirigeant · propriétaire") : business.role === 'CASHIER' ? L('Caissier · carnet seulement') : L("Assistant · préparation")}</dd></div><div><dt>{L("Pays de l’entreprise")}</dt><dd>{countryName(business.country)}</dd></div></dl>{business.role === 'OWNER' && <p style={{ margin: L("14px 0") }}><Button variant="outline" disabled={exporting} onClick={() => void exportDossier()}><Download size={16} />{L("Exporter le dossier et son manifeste")}</Button><small className="aux-small-copy" style={{ display: 'block', marginTop: 8 }}>{L("Métadonnées et suivi uniquement. Les fichiers originaux ne sont pas inclus dans cet export.")}</small></p>}<button className="aux-button aux-logout" onClick={onLogout}><LogOut size={16} />{L("Fermer la session")}</button></div><PasskeyCard /><WhatsAppSecurityCard /><WhatsAppLinkCard /><WhatsAppAlertsCard businessId={business.id} /><EmailAlertsCard /><RecoveryPrefCard /><div className="aux-panel aux-padded"><div className="aux-section-title"><LockKeyhole size={20} /><h3>{L("Accès et sécurité")}</h3></div><div className="aux-environment-tag"><span />{L("Ton compte sécurisé")}</div><p className="aux-body-copy">{L("Ton compte est authentifié et les accès sont vérifiés selon ton entreprise. Les démarches officielles restent fermées tant que les habilitations nationales ne sont pas validées.")}</p><ul className="aux-security-list"><li><ShieldCheck size={17} /><span>{L("Contrôles d’accès côté serveur selon l’entreprise et le rôle.")}</span></li><li><ShieldCheck size={17} /><span>{L("Actions métier rattachées à un utilisateur et journalisées.")}</span></li><li><ShieldAlert size={17} /><span>{L("Connexion par empreinte ou visage et code WhatsApp : à activer dans les cartes ci-contre.")}</span></li></ul><div className="aux-note">{L("Tes fichiers originaux sont conservés séparément du manifeste exporté.")}</div></div></div>}
    {tab === 'data' && <div role="tabpanel" id="settings-panel-data" aria-labelledby="settings-tab-data"><MyDataPanel /></div>}
    {tab === 'offline' && <div role="tabpanel" id="settings-panel-offline" aria-labelledby="settings-tab-offline"><InstallAppCard /><div style={{ marginBottom: 14 }}><DataSaverToggle /></div><OfflineCenter /></div>}
    {tab === 'businesses' && <div role="tabpanel" id="settings-panel-businesses" aria-labelledby="settings-tab-businesses" className="aux-settings-grid"><div className="aux-panel aux-padded"><div className="aux-section-title"><Building2 size={20} /><h3>{L("Entreprises accessibles")}</h3></div><div className="aux-business-list">{session.businesses.map(item => <article key={item.id}><span className="aux-company-avatar">{item.name.slice(0, 2).toUpperCase()}</span><div><h4>{item.name}</h4><p>{formName(item.legalForm, item.country)} · {item.city} · {item.role === 'OWNER' ? L("Dirigeant") : item.role === 'CASHIER' ? L('Caissier') : L("Assistant")}</p><small>{item.id}</small></div>{item.id === business.id && <span className="aux-current">{L("Active")}</span>}</article>)}</div><p className="aux-small-copy">{L("La présence d’un profil dans ton espace ne vaut pas immatriculation. Les justificatifs restent à vérifier.")}</p></div>{business.role === 'OWNER' && <CashierAccess businessId={business.id} />}{business.role === 'OWNER' && <AdvisorAccess businessId={business.id} />}{business.role === 'OWNER' && <ConnectedApps businessId={business.id} />}<div className="aux-panel aux-padded"><div className="aux-section-title"><Building2 size={20} /><h3>{L("Ajouter un profil entreprise")}</h3></div>{business.role !== 'OWNER' ? <div className="aux-note">{L("La création d’une entreprise est réservée au dirigeant. Tu peux préparer les dossiers auxquels tu as accès.")}</div> : <form className="aux-form" onSubmit={createBusiness}><label>{L("Dénomination")}<input required minLength={2} maxLength={150} value={name} onChange={event => setName(event.target.value)} placeholder={L("Ex. Atelier des Lagunes")} /></label><label>{L("Pays")}<CountrySearchSelect kind="registration" label={L('Pays')} value={country} onChange={code => { setCountry(code); setCity(''); }} /></label><div className="aux-form-row"><label>{L("Forme juridique")}<select value={legalForm} onChange={event => setLegalForm(event.target.value)}>{(nationalFormOptions(country)?.map(o => o.code) ?? ['EI', 'SARLU', 'SARL', 'SASU', 'SAS', 'SA', ...(structureOffered('SCI', country) ? STRUCTURE_CODES : [])]).map(value => <option key={value} value={value}>{value === 'BUREAU_REP' ? L('Bureau de représentation') : value === 'SUCCURSALE' ? L('Succursale') : value === 'FILIALE_ETR' ? L('Filiale d’une société étrangère') : formName(value, country)}</option>)}</select></label><label>{L("Ville")}<input required maxLength={100} value={city} onChange={event => setCity(event.target.value)} /></label></div><label>{L("Activité principale")}<textarea required minLength={3} maxLength={1000} rows={3} value={activity} onChange={event => setActivity(event.target.value)} placeholder={L("Décris l’activité de l’entreprise")} /></label><p className="aux-small-copy">{L("Contexte pays préparatoire : règles nationales à vérifier par Legalis Africa. Aucun dépôt ni certification officielle.")}</p>{error && <p className="aux-feedback aux-error" role="alert">{error}</p>}{success && <p className="aux-feedback aux-success" role="status"><CheckCircle2 size={17} />{success}</p>}<button className="aux-button aux-primary" disabled={busy}>{busy ? L("Création…") : L("Créer le profil")}<ArrowRight size={16} /></button></form>}</div></div>}
    {tab === 'connectors' && <div role="tabpanel" id="settings-panel-connectors" aria-labelledby="settings-tab-connectors"><div className="aux-note aux-connector-note"><LockKeyhole size={19} /><div><strong>{L("Des connexions soumises à habilitation")}</strong><p>{L("Les intégrations externes restent fermées. Une convention, un prestataire et les preuves requises doivent être validés avant leur activation.")}</p></div></div><div className="aux-connectors">{connectors.map(connector => <article className="aux-panel aux-padded" key={connector.id}><div className="aux-connector-top"><span className="aux-connector-icon"><Link2 size={21} /></span><span className="aux-locked"><LockKeyhole size={12} />{L("Non connecté")}</span></div><h3>{connector.name}</h3><p className="aux-body-copy">{connector.description}</p><div className="aux-gate"><span>{L("Prérequis d’activation")}</span><p>{connector.requirement}</p></div></article>)}</div>{!connectors.length && <div className="aux-panel aux-empty"><Link2 size={28} /><h3>{L("Aucune intégration disponible")}</h3><p>{L("Le catalogue apparaîtra lorsque les connecteurs seront configurés côté serveur.")}</p></div>}</div>}
  </section>;
}

const ACTION_LABELS: Record<string, string> = { DEMO_INITIALIZED: 'Espace de démonstration initialisé', BUSINESS_CREATED: 'Profil entreprise créé', DOCUMENT_UPLOADED: 'Document ajouté', DOCUMENT_DOWNLOADED: 'Document téléchargé', DOCUMENT_SHARED: 'Lien de partage créé', DOCUMENT_SHARE_REVOKED: 'Partage révoqué', SHARED_DOCUMENT_DOWNLOADED: 'Document téléchargé via un lien de partage', DOCUMENT_DEDUPLICATED: 'Document déjà conservé', EVIDENCE_EXPORTED: 'Dossier exporté', FINANCING_CONSENT_REVOKED: L("Intention de partage retirée"), CEPICI_DRAFT_GENERATED: 'Projet de formulaire CEPICI préparé', CEPICI_OFFICIAL_FORM_FILLED: 'Formulaire officiel CEPICI rempli', OSC_FORM_FILLED: 'Formulaire OSC rempli', DOCUMENT_STORED: 'Document archivé dans le coffre', FORMALIZATION_DOSSIER_GENERATED: 'Dossier de formalisation généré', MANDATE_GENERATED: 'Mandat de formalités préparé', LIBRARY_DRAFT_GENERATED: 'Actes de création préparés', FUNDING_DOC_GENERATED: 'Document de financement généré', CONTRACT_DRAFT_GENERATED: 'Projet de contrat préparé', CONTRACT_GENERATED: 'Contrat généré', CONTRACT_REVIEWED: 'Contrat relu', BUSINESS_CREATED_DRAFT: 'Entreprise ajoutée', DOCUMENT_REVIEWED_BY_STAFF: 'Document contrôlé par l’équipe', PRODUCT_PUBLISHED: 'Produit publié dans la boutique', PRODUCT_REMOVED: 'Produit retiré de la boutique', DOCUMENT_SIGNED: 'Document signé', ADMIN_REVIEW_APPROVED: 'Dossier validé par l’équipe', SIGNATURE_REQUESTED: 'Signature demandée', SIGNATURE_COMPLETED: 'Signatures terminées', SEAT_PLAN_GENERATED: 'Plan de localisation préparé', PUBLIC_PROFILE_PUBLISHED: 'Profil public publié', DOCUMENT_DUPLICATE_REUSED: 'Document déjà conservé réutilisé', EVIDENCE_MANIFEST_EXPORTED: 'Preuves exportées', APPOINTMENT_REQUESTED: 'Rendez-vous demandé', APPOINTMENT_CANCELLED: 'Rendez-vous annulé' };
function actionParts(action: string): string[] {
  if (ACTION_LABELS[action]) return [L(ACTION_LABELS[action])];
  const domain: Record<string, string> = { FORMALIZATIONS: 'Dossier de création', INVOICES: 'Facture brouillon', CONTRACTS: 'Contrat', OBLIGATIONS: 'Obligation', FINANCING: 'Dossier de financement', OPPORTUNITIES: 'Opportunité', TICKETS: 'Demande d’assistance', PERMITS: 'Dossier d’agrément', REGISTRY: 'Inscription au registre', JOURNAL: L("Écriture comptable") };
  const state: Record<string, string> = { CREATED: 'créé', UPDATED: 'modifié', IN_REVIEW: 'en revue', APPROVED: 'validé en interne', PREPARED: 'préparé', DRAFT: 'repris en brouillon', CLOSED: 'clôturé', IN_PROGRESS: 'en cours', WON: 'gagnée', LOST: 'perdue', AUTO_APPROVED: 'validé automatiquement', DRAFT_CREATED: 'brouillon créé' };
  for (const [prefix, label] of Object.entries(domain)) if (action.startsWith(prefix + '_')) return [L(label), L(state[action.slice(prefix.length + 1)] || 'mis à jour')];
  if (action.startsWith('GATE_BLOCKED_')) return [L('Opération externe bloquée')];
  const committed = /^([a-z_]+)_(INSERT|UPDATE|DELETE)_COMMITTED$/.exec(action);
  if (committed) return [L(committed[1] === 'documents' ? 'Document archivé' : committed[1] === 'records' ? 'Dossier enregistré' : 'Enregistrement confirmé')];
  return [action];
}
function actionLabel(action: string): string { return actionParts(action).join(' · '); }

type ActivityPage = { items: AuditItem[]; nextBefore: number | null };
/** V6 : journal lu côté serveur par pages de 50 (plus récent d'abord) ; « plus anciens » charge la page suivante. */
export function ActivityView({ businessId }: { businessId: string }) {
  const [items, setItems] = useState<AuditItem[]>([]);
  const [nextBefore, setNextBefore] = useState<number | null>(null);
  const [busy, setBusy] = useState(true);
  const [loadError, setLoadError] = useState('');
  const fetchPage = async (before: number | null) => {
    setBusy(true); setLoadError('');
    try {
      const page = await request<ActivityPage>(`/v2/businesses/${businessId}/activity${before ? `/${before}` : ''}`);
      setItems(current => before ? [...current, ...page.items.filter(i => !current.some(c => c.id === i.id))] : page.items);
      setNextBefore(page.nextBefore);
    } catch (e) { setLoadError(userErrorText(e, L('Le journal n’a pas pu être chargé.'))); }
    finally { setBusy(false); }
  };
  useEffect(() => { setItems([]); setNextBefore(null); void fetchPage(null); }, [businessId]); // eslint-disable-line react-hooks/exhaustive-deps
  const [search, setSearch] = useState('');
  const filtered = items.filter(item => `${item.action} ${item.actor} ${item.targetId} ${actionLabel(item.action)}`.toLocaleLowerCase('fr').includes(search.toLocaleLowerCase('fr')));
  const paged = usePaged(filtered, search);
  return <section><div className="aux-heading"><div><span className="aux-eyebrow">{L('Traçabilité')} · Business Core</span><h2>{L("Journal d’activité")}</h2><p>{L("Retrouve les actions effectuées dans l’entreprise active.")}</p></div><span className="aux-count"><ShieldCheck size={16} />{items.length}{nextBefore !== null ? '+' : ''} {L(items.length > 1 ? 'événements' : 'événement')}</span></div><div className="aux-panel">{loadError && <div className="one-error" role="alert">{loadError} <button onClick={() => void fetchPage(null)}>{L('Réessayer')}</button></div>}<div className="aux-toolbar"><label className="aux-search"><Search size={17} /><input placeholder={L("Rechercher une action, un acteur…")} value={search} onChange={event => setSearch(event.target.value)} aria-label={L("Rechercher dans le journal")} /></label></div>{filtered.length ? <><ol className="aux-timeline">{paged.visible.map(item => <li key={item.id}><span className="aux-timeline-dot" /><div><div className="aux-timeline-heading"><strong>{actionParts(item.action).map((p, i) => <span key={i}>{i > 0 && ' · '}{p}</span>)}</strong><time dateTime={item.createdAt}>{new Date(item.createdAt).toLocaleString(appLocale(), { dateStyle: 'medium', timeStyle: 'short' })}</time></div><p>{item.actor} <span>·</span> <code>{item.targetId || 'Compte'}</code></p><details><summary>{L("Référence de traçabilité")}</summary><code className="aux-hash">{item.hash}</code><small>{L('Événement')} {item.id}</small></details></div></li>)}</ol><Pager page={paged.page} total={paged.total} onPage={paged.setPage} />{nextBefore !== null && <div className="c5-actions aux-more"><Button type="button" variant="outline" size="sm" disabled={busy} onClick={() => void fetchPage(nextBefore)}>{busy ? L('Chargement…') : L('Charger les événements plus anciens')}</Button></div>}</> : busy ? <div className="aux-empty" role="status"><ShieldCheck size={30} /><h3>{L('Chargement du journal…')}</h3></div> : <div className="aux-empty"><ShieldCheck size={30} /><h3>{items.length ? L("Aucune action correspondante") : L("Le journal est encore vide")}</h3><p>{items.length ? L("Essaie un autre terme de recherche.") : L("Les actions réalisées sur les dossiers et documents apparaîtront ici.")}</p></div>}<div className="aux-panel-foot"><ShieldCheck size={15} /><span>{L("Horodatage serveur et empreinte de chaînage conservés pour chaque événement.")}</span></div></div></section>;
}
