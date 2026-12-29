// Pure guided collection. A linked phone stages answers, never authorizes a business mutation.
import { toOfficial } from './whatsappOfficial';
import { formName, nationalFormOptions } from './countryForms';
import { KORA_TEMPLATES, koraTemplate } from './kora';
import { koraCountry } from './koraNational';
import { koraGlobalIds } from './koraGlobal';
import { waLabel, type WaFeature, type WaLang } from './whatsappTransactionCatalog';
import type { Business, ResourceKind } from './types';
import { ADVANCED_FEATURES, advancedFields, advancedError } from './whatsappAdvanced';
import type { InboundMediaRef } from './whatsappMedia';
import { AMENDMENTS, amendmentSpec } from './amendments';

export const WA_DRAFT_KEY = '_waDraft';
export const WA_DRAFT_MAX = 64000;
export const WA_DRAFT_TTL = 24 * 3600_000;
type Values = Record<string, string | number | boolean>;
export type Field = { key: string; label: WaFeature['labels']; type?: 'number' | 'date' | 'boolean' | 'media'; min?: number; optional?: boolean; choices?: { value: string; label: string }[] };
export type WaDraft = { version: 1; id: string; userId: string; feature: string; country: string; businessId: string | null; businessName: string; businessLegalForm?: string; closingTransfer?: boolean; phase: 'business' | 'fields' | 'review' | 'ready'; index: number; values: Values; paused: boolean; expiresAt: number };
export type WaNativeContext = { userId: string; businesses: (Pick<Business, 'id' | 'name' | 'country' | 'legalForm' | 'activity' | 'city'> & { closingTransfer?: boolean })[]; draftId: string };
const title: Field = { key: 'title', label: ['Nom du dossier', 'File title', 'Nome do processo', 'Nombre del expediente', 'اسم الملف'] };
const f = (key: string, label: Field['label'], type?: Field['type'], min = 1): Field => ({ key, label, ...(type ? { type, min } : {}) });
export const NATIVE_FEATURES = ['create', 'registered', 'contracts', 'invoices', 'financing', 'opportunities', 'support', 'permits', 'registry', 'treasury', ...ADVANCED_FEATURES] as const;
export const NATIVE_KINDS: Record<string, ResourceKind> = { dossiers: 'formalizations', contracts: 'contracts', invoices: 'invoices', financing: 'financing', opportunities: 'opportunities', support: 'tickets', permits: 'permits', registry: 'registry', treasury: 'obligations' };
export const nativeText = (lang: WaLang, labels: Field['label']) => waLabel(labels, lang);
const texts = {
  link: ['🔗 Pour continuer, relie d’abord ton numéro à ton compte : Paramètres → WhatsApp. Ça prend 1 minute. 🔒 Ne m’envoie jamais ton mot de passe ni un code de connexion ici.', 'Link your number in Settings → WhatsApp first. Do not send a password or sign-in code here.', 'Liga primeiro o número em Definições → WhatsApp. Não envies senhas nem códigos de acesso aqui.', 'Vincula primero tu número en Ajustes → WhatsApp. No envíes contraseñas ni códigos de acceso aquí.', 'اربط رقمك أولا في الإعدادات ← واتساب. لا ترسل كلمة المرور أو رمز الدخول هنا.'],
  business: ['🏢 Pour quelle entreprise ? Envoie son numéro.', 'Choose your business in this country.', 'Escolhe a tua empresa neste país.', 'Elige tu empresa en este país.', 'اختر شركتك في هذا البلد.'],
  none: ['Je ne trouve pas encore d’entreprise à ton nom dans ce pays. 🌱 Pas de souci : commence par « Je crée mon entreprise », je t’accompagne !', 'No accessible business in this country. Start with Create my business.', 'Nenhuma empresa acessível neste país. Começa por criar a tua empresa.', 'No hay empresas accesibles en este país. Empieza por crear tu empresa.', 'لا توجد شركة متاحة في هذا البلد. ابدأ بإنشاء شركتك.'],
  invalid: ['🤔 Je n’ai pas bien compris. Réessaie en répondant à la question juste au-dessus.', '🤔 I didn’t quite get that. Please answer the question just above.', 'Resposta inválida. Responde à pergunta atual.', 'Respuesta no válida. Responde a la pregunta actual.', 'إجابة غير صالحة. أجب عن السؤال الحالي.'],
  commands: ['RETOUR · ANNULER · MENU', 'BACK · CANCEL · MENU', 'VOLTAR · CANCELAR · MENU', 'VOLVER · CANCELAR · MENU', 'RETOUR · ANNULER · MENU'],
  review: ['📋 Voici le récapitulatif. Tout est bon ? Envoie CONFIRMER ✅ — ou RETOUR pour corriger la dernière réponse.', 'Check your answers. CONFIRM prepares confirmation in your account; BACK edits the last answer.', 'Verifica as respostas. CONFIRMAR prepara a confirmação na tua conta; VOLTAR corrige a última resposta.', 'Revisa tus respuestas. CONFIRMAR prepara la confirmación en tu cuenta; VOLVER corrige la última respuesta.', 'راجع إجاباتك. CONFIRMER يجهز التأكيد في حسابك؛ RETOUR يعدل الإجابة الأخيرة.'],
  ready: ['🎉 Bravo, c’est prêt ! Il ne reste qu’une étape : ouvre ton compte → Paramètres → WhatsApp → Démarches à confirmer. Tant que tu n’as pas confirmé, rien n’est enregistré, signé ou payé.', '🎉 Great, it’s ready! One last step: open your account → Settings → WhatsApp → Requests to confirm. Until you confirm, nothing is recorded, signed or paid.', 'Respostas prontas. Abre a conta → Definições → WhatsApp → Processos a confirmar. Nada foi registado na empresa, assinado ou pago ainda.', 'Respuestas listas. Abre tu cuenta → Ajustes → WhatsApp → Trámites por confirmar. Aún no se ha registrado nada en tu empresa, firmado ni pagado.', 'إجاباتك جاهزة. افتح حسابك ← الإعدادات ← واتساب ← الطلبات للتأكيد. لم يسجل شيء في شركتك أو يوقع أو يدفع بعد.'],
  cancelled: ['👍 C’est annulé, rien n’a été créé. Envoie MENU quand tu veux reprendre.', '👍 Cancelled, nothing was created. Send MENU whenever you want to start again.', 'Preenchimento cancelado. Nenhum processo criado.', 'Entrada cancelada. No se creó ningún expediente.', 'تم إلغاء الإدخال. لم ينشأ ملف.'],
  pending: ['⏸️ Tu avais commencé quelque chose. On reprend ? Envoie CONTINUER — ou ANNULER pour repartir de zéro.', 'An entry is already pending. CONTINUE to resume, CANCEL to erase it.', 'Já existe um preenchimento. CONTINUAR para retomar, CANCELAR para apagar.', 'Ya hay una entrada pendiente. CONTINUAR para seguir, CANCELAR para borrarla.', 'يوجد إدخال قيد الإعداد. CONTINUER للمتابعة أو ANNULER لحذفه.'],
} satisfies Record<string, Field['label']>;
export const waNativeMessage = (key: keyof typeof texts, lang: WaLang) => nativeText(lang, texts[key]);

export function nativeFields(d: WaDraft): Field[] {
  const advanced = advancedFields(d); if (advanced) return advanced;
  const names = nationalFormOptions(d.country) ?? ['EI', 'SARLU', 'SARL', 'SASU', 'SAS', 'SA'].map(value => ({ code: value, label: formName(value, d.country) }));
  const money = f('amount', ['Montant (FCFA)', 'Amount (FCFA)', 'Montante (FCFA)', 'Importe (FCFA)', 'المبلغ (FCFA)'], 'number');
  const client = f('client', ['Nom du client', 'Client name', 'Nome do cliente', 'Nombre del cliente', 'اسم العميل']);
  const notes = f('notes', ['Notes', 'Notes', 'Notas', 'Notas', 'ملاحظات']);
  if (d.feature === 'create' || d.feature === 'registered') return [
    f('name', ['Nom de l’entreprise', 'Business name', 'Nome da empresa', 'Nombre de la empresa', 'اسم الشركة']),
    { key: 'legalForm', label: ['Forme juridique', 'Legal form', 'Forma jurídica', 'Forma jurídica', 'الشكل القانوني'], choices: names.map(n => ({ value: n.code, label: n.label })) },
    f('activity', ['Activité', 'Activity', 'Atividade', 'Actividad', 'النشاط']), f('city', ['Ville', 'City', 'Cidade', 'Ciudad', 'المدينة']),
  ];
  if (d.feature === 'contracts') {
    const available = KORA_TEMPLATES.filter(t => koraCountry(d.country) || koraGlobalIds(d.country).includes(t.id));
    const template = koraTemplate(d.values['template']);
    return [title, { key: 'template', label: ['Modèle de contrat', 'Contract template', 'Modelo de contrato', 'Modelo de contrato', 'نموذج العقد'], choices: available.map(t => ({ value: t.id, label: t.label })) },
      ...(template?.fields ?? []).map(field => ({ key: field.key, label: [field.label, field.label, field.label, field.label, field.label] as Field['label'], ...(field.type === 'number' || field.type === 'date' ? { type: field.type } : {}), min: field.min ?? 0 }))];
  }
  const fields: Record<string, Field[]> = {
    invoices: [title, client, f('description', ['Description', 'Description', 'Descrição', 'Descripción', 'الوصف']), f('quantity', ['Quantité', 'Quantity', 'Quantidade', 'Cantidad', 'الكمية'], 'number'), f('unitPrice', ['Prix unitaire (FCFA)', 'Unit price (FCFA)', 'Preço unitário (FCFA)', 'Precio unitario (FCFA)', 'سعر الوحدة (FCFA)'], 'number')],
    financing: [title, money, f('purpose', ['Objet du financement', 'Funding purpose', 'Objetivo do financiamento', 'Objeto de la financiación', 'غرض التمويل'])],
    opportunities: [title, client, money, notes],
    support: [title, f('category', ['Sujet', 'Subject', 'Assunto', 'Asunto', 'الموضوع']), f('message', ['Ta demande', 'Your request', 'O teu pedido', 'Tu solicitud', 'طلبك'])],
    permits: [title, f('sector', ['Secteur', 'Sector', 'Setor', 'Sector', 'القطاع']), f('authority', ['Autorité compétente', 'Competent authority', 'Autoridade competente', 'Autoridad competente', 'الجهة المختصة']), f('source', ['Source officielle', 'Official source', 'Fonte oficial', 'Fuente oficial', 'المصدر الرسمي']), notes],
    treasury: [title, f('dueDate', ['Date d’échéance (AAAA-MM-JJ)', 'Due date (YYYY-MM-DD)', 'Data limite (AAAA-MM-DD)', 'Vencimiento (AAAA-MM-DD)', 'تاريخ الاستحقاق (YYYY-MM-DD)'], 'date'), f('responsible', ['Responsable', 'Responsible person', 'Responsável', 'Responsable', 'المسؤول']), f('source', ['Source', 'Source', 'Fonte', 'Fuente', 'المصدر'])],
    registry: [title, { key: 'entryType', label: ['Type d’inscription', 'Entry type', 'Tipo de inscrição', 'Tipo de inscripción', 'نوع القيد'], choices: [{ value: 'ASSOCIATE', label: 'Associé' }, { value: 'DECISION', label: 'Décision / procès-verbal' }, ...(koraCountry(d.country) ? [{ value: 'AMENDMENT', label: 'Modification statutaire — préparation' }] : [])] }, f('name', ['Nom ou intitulé', 'Name or title', 'Nome ou título', 'Nombre o título', 'الاسم أو العنوان']),
      ...(d.values['entryType'] === 'AMENDMENT' ? [{ key: 'amendmentType', label: ['Modification à préparer', 'Amendment to prepare', 'Alteração a preparar', 'Cambio a preparar', 'التعديل المطلوب'], choices: Object.entries(AMENDMENTS).map(([value, a]) => ({ value, label: a.label })) } as Field, ...(amendmentSpec(d.values['amendmentType'])?.fields ?? []).map(field => ({ key: field.key, label: [field.label, field.label, field.label, field.label, field.label] as Field['label'], ...(field.type === 'date' || field.type === 'number' ? { type: field.type } : {}) }))] : d.values['entryType'] === 'DECISION' ? [f('decisionDate', ['Date (AAAA-MM-JJ)', 'Date (YYYY-MM-DD)', 'Data (AAAA-MM-DD)', 'Fecha (AAAA-MM-DD)', 'التاريخ (YYYY-MM-DD)'], 'date'), { key: 'decisionType', label: ['Organe qui décide', 'Decision body', 'Órgão de decisão', 'Órgano de decisión', 'الجهة التي تقرر'], choices: [{ value: 'AGO', label: 'Assemblée générale ordinaire' }, { value: 'AGE', label: 'Assemblée générale extraordinaire' }, { value: 'GERANCE', label: 'Gérance / direction' }, { value: 'ASSOCIE_UNIQUE', label: 'Associé unique' }] } as Field, f('summary', ['Décision', 'Decision', 'Decisão', 'Decisión', 'القرار'])] : [f('shares', ['Nombre de parts', 'Number of shares', 'Número de quotas', 'Número de participaciones', 'عدد الحصص'], 'number'), { ...f('contribution', ['Apport (FCFA, - si aucun)', 'Contribution (FCFA, - if none)', 'Entrada (FCFA, - se nenhuma)', 'Aportación (FCFA, - si no)', 'المساهمة (FCFA، - إن لم توجد)'], 'number', 0), optional: true }, { ...f('role', ['Rôle (- si aucun)', 'Role (- if none)', 'Função (- se nenhuma)', 'Cargo (- si no)', 'الدور (- إن لم يوجد)']), optional: true }])],
  };
  // A quote prepared in the conversation keeps its nature and validity date until it is confirmed in the account.
  if (d.feature === 'invoices' && d.values['docType'] === 'QUOTE') return [...(fields['invoices'] ?? []),
    { key: 'docType', label: ['Document', 'Document', 'Documento', 'Documento', 'المستند'], choices: [{ value: 'QUOTE', label: 'Devis' }] },
    { ...f('validUntil', ['Valable jusqu’au', 'Valid until', 'Válido até', 'Válido hasta', 'صالح حتى'], 'date'), optional: true }];
  return fields[d.feature] ?? [];
}
export function parseNativeValue(field: Field, input: string): string | number | boolean | null {
  const text = input.trim();
  if (field.optional && (text === '-' || text === '')) return '';
  if (!text || text.length > (field.key === 'title' ? 160 : field.key === 'name' || field.key === 'city' ? 120 : 500)) return null;
  if (field.choices) { const value = field.choices[Number(text) - 1]?.value ?? field.choices.find(c => c.value.toUpperCase() === text.toUpperCase())?.value; return value === undefined ? null : field.type === 'boolean' ? value === 'true' : value; }
  if (field.type === 'number') { if (!/^\d{1,13}$/.test(text)) return null; const n = Number(text); return Number.isSafeInteger(n) && n >= (field.min ?? 1) && n <= 1e12 ? n : null; }
  if (field.type === 'date') { const date = new Date(`${text}T12:00:00Z`); if (!/^\d{4}-\d{2}-\d{2}$/.test(text) || !Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== text) return null; }
  return text;
}
export function readWaDraft(answers: Record<string, string>, now = Date.now()): WaDraft | null {
  try {
    const raw = answers[WA_DRAFT_KEY]; if (!raw || raw.length > WA_DRAFT_MAX) return null;
    const d = JSON.parse(raw) as WaDraft;
    if (d.version !== 1 || typeof d.id !== 'string' || !/^[0-9a-f-]{36}$/i.test(d.id) || typeof d.userId !== 'string' || typeof d.country !== 'string' || !/^[A-Z]{2}$/.test(d.country) || !NATIVE_FEATURES.some(f => f === d.feature) || !['business', 'fields', 'review', 'ready'].includes(d.phase) || !Number.isInteger(d.index) || d.index < 0 || d.index > 500 || typeof d.expiresAt !== 'number' || d.expiresAt <= now || !d.values || typeof d.values !== 'object' || Array.isArray(d.values) || Object.values(d.values).some(v => !['string', 'number', 'boolean'].includes(typeof v))) return null;
    return d;
  } catch { return null; }
}
export function nativePayload(d: WaDraft): { title: string; data: Values } {
  const fields = nativeFields(d);
  const values: Values = {};
  for (const field of fields) { const value = d.values[field.key]; const parsed = parseNativeValue(field, String(value ?? '')); if (parsed === null || (field.key === 'subscriberCount' && Number(parsed) > 20) || (field.key === 'lineCount' && (Number(parsed) < 2 || Number(parsed) > 100))) throw new Error('Réponses incomplètes ou invalides.'); if (field.optional && parsed === '') continue; values[field.key] = parsed; }
  const heading = String(values['title'] ?? values['name'] ?? ''); delete values['title'];
  // No consent, mandate, paid, signed or official status inferred from a chat answer.
  return { title: heading, data: values };
}
export function nativePrompt(d: WaDraft, lang: WaLang, businesses: WaNativeContext['businesses']): string {
  if (d.phase === 'business') return [waNativeMessage('business', lang), ...businesses.filter(b => b.country === d.country).map((b, i) => `${i + 1} · ${b.name.length > 50 ? `${b.name.slice(0, 49)}…` : b.name}`), waNativeMessage('commands', lang)].join('\n');
  const fields = nativeFields(d);
  if (d.phase === 'review' || d.phase === 'ready') return [d.businessName || d.country, ...fields.slice(0, 15).map(field => `${nativeText(lang, field.label)} : ${field.type === 'media' ? 'PDF / JPG / PNG' : toOfficial(field.choices?.find(c => c.value === String(d.values[field.key]))?.label ?? String(d.values[field.key] ?? '').slice(0, 100), field.choices ? lang : 'fr')}`), ...(fields.length > 15 ? [nativeText(lang, ['Toutes les réponses sont disponibles dans ton compte.', 'All answers are available in your account.', 'Todas as respostas estão na tua conta.', 'Todas las respuestas están en tu cuenta.', 'جميع الإجابات متاحة في حسابك.'])] : []), waNativeMessage(d.phase === 'ready' ? 'ready' : 'review', lang)].join('\n');
  const field = fields[d.index];
  if (!field) return waNativeMessage('invalid', lang);
  return [`${d.index + 1}/${fields.length} · ${nativeText(lang, field.label)}`, ...(field.choices?.map((c, i) => `${i + 1} · ${toOfficial(c.label, lang)}`) ?? []), waNativeMessage('commands', lang)].join('\n');
}
export function startNative(feature: string, country: string, context: WaNativeContext, now: number): WaDraft | null {
  if (!NATIVE_FEATURES.some(f => f === feature)) return null;
  if (!['create', 'registered'].includes(feature) && !context.businesses.some(b => b.country === country)) return null;
  return { version: 1, id: context.draftId, userId: context.userId, feature, country, businessId: null, businessName: '', phase: ['create', 'registered'].includes(feature) ? 'fields' : 'business', index: 0, values: {}, paused: false, expiresAt: now + WA_DRAFT_TTL };
}
export function nativeAnswer(d: WaDraft, input: string, lang: WaLang, context: WaNativeContext): { draft: WaDraft; reply: string } {
  const next = { ...d, values: { ...d.values } };
  const word = input.trim().toUpperCase();
  if (['RETOUR', 'BACK', 'VOLTAR', 'VOLVER'].includes(word) && next.phase !== 'ready') {
    if (next.phase === 'review') { next.phase = 'fields'; next.index = nativeFields(next).length - 1; }
    else if (next.phase === 'fields' && next.index > 0) next.index--;
    else if (!['create', 'registered'].includes(next.feature)) { next.phase = 'business'; next.businessId = null; next.values = {}; }
    for (const field of nativeFields(next).slice(next.index)) delete next.values[field.key];
    return { draft: next, reply: nativePrompt(next, lang, context.businesses) };
  }
  if (next.phase === 'business') {
    const b = context.businesses.filter(b => b.country === next.country)[Number(input) - 1];
    if (!b) return { draft: next, reply: waNativeMessage('invalid', lang) + '\n' + nativePrompt(next, lang, context.businesses) };
    next.businessId = b.id; next.businessName = b.name; next.businessLegalForm = b.legalForm; next.closingTransfer = b.closingTransfer ?? false; next.phase = 'fields';
  } else if (next.phase === 'fields') {
    const field = nativeFields(next)[next.index]; const value = field ? parseNativeValue(field, input) : null;
    if (!field || field.type === 'media' || value === null || (field.key === 'subscriberCount' && Number(value) > 20) || (field.key === 'lineCount' && (Number(value) < 2 || Number(value) > 100))) return { draft: next, reply: waNativeMessage('invalid', lang) + '\n' + nativePrompt(next, lang, context.businesses) };
    if ((field.key === 'canPayDebts' && value === false) || (field.key === 'sameCountry' && value === false) || (field.key === 'outcome' && value === 'DEBTS')) return { draft: next, reply: (lang === 'fr' ? 'Cette démarche simple n’est pas possible dans cette situation. Prends contact avec un juriste Legalis Africa.' : waNativeMessage('invalid', lang)) + '\n' + nativePrompt(next, lang, context.businesses) };
    next.values[field.key] = value; next.index++;
  } else if (next.phase === 'review' && ['CONFIRMER', 'CONFIRM', 'CONFIRMAR'].includes(word)) { nativePayload(next); next.phase = 'ready'; }
  if (next.phase === 'fields') {
    let field = nativeFields(next)[next.index];
    while (field && field.type !== 'media' && next.values[field.key] !== undefined && parseNativeValue(field, String(next.values[field.key])) !== null) { next.index++; field = nativeFields(next)[next.index]; }
    if (!field) { const err = advancedError(next, new Date().toISOString().slice(0, 10)); if (err) { next.index = Math.max(0, nativeFields(next).length - 1); return { draft: next, reply: err + '\n' + nativePrompt(next, lang, context.businesses) }; } next.phase = 'review'; }
  }
  return { draft: next, reply: nativePrompt(next, lang, context.businesses) };
}

/** Only a verified inbound media message can satisfy an attachment question, never a typed identifier. */
export function nativeMediaAnswer(d: WaDraft, messageId: string, media: InboundMediaRef, lang: WaLang, context: WaNativeContext): { draft: WaDraft; reply: string } {
  const current = nativeFields(d)[d.index];
  if (d.userId !== context.userId || d.paused || d.phase !== 'fields' || current?.type !== 'media' || !['application/pdf', 'image/jpeg', 'image/png'].includes(media.mime ?? '') || !['document', 'image'].includes(media.kind)) return { draft: d, reply: waNativeMessage('invalid', lang) + '\n' + nativePrompt(d, lang, context.businesses) };
  const next: WaDraft = { ...d, values: { ...d.values, [current.key]: messageId }, index: d.index + 1, phase: 'review' };
  return { draft: next, reply: nativePrompt(next, lang, context.businesses) };
}