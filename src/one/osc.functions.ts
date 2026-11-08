import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { OSC_CATEGORIES, oscDocuments, oscErrors, type OscCategory } from './osc';

const person = z.object({ nom: z.string().max(200), fonction: z.string().max(120).optional() });
const str = z.string().max(2000).optional();
const schema = z.object({
  categorie_osc: z.enum(Object.keys(OSC_CATEGORIES) as [OscCategory, ...OscCategory[]]),
  denomination: str, sigle: str, objet: str, adresse_siege: str, adresse_postale: str, telephone: str, email: str, date_agc: str,
  lieu_agc: str, heure_agc: str, lieu_signature: str, date_signature: str, duree: str, duree_mandat: str,
  fondateurs: z.array(person).max(60).optional(), dirigeants: z.array(person).max(60).optional(), commissaires: z.array(person).max(60).optional(),
  pays_intervention: z.array(z.string().max(80)).max(60).optional(), organisations_membres: z.array(z.string().max(200)).max(200).optional(),
  autorite_spirituelle: str, dotation_initiale: z.number().int().nonnegative().optional(), modele_officiel_statuts_valide: z.boolean().optional(),
  pays: z.string().regex(/^[A-Z]{2}$/).optional(),
});

// Tableaux des listes : mêmes colonnes que le générateur du kit (ligne_<n>_<colonne>).
const ROWS: Record<string, [string, string[]]> = {
  'OSC-006': ['fondateurs', ['numero', 'nom', 'nationalite', 'profession', 'date_naissance', 'domicile_adresse']],
  'OSC-007': ['dirigeants', ['numero', 'nom', 'fonction', 'nationalite', 'profession', 'date_naissance', 'domicile_adresse']],
  'OSC-008': ['presence', ['numero', 'nom', 'qualite', 'telephone', 'signature']],
  'OSC-009': ['commissaires', ['numero', 'nom', 'qualite', 'profession', 'adresse', 'signature']],
  'OSC-071': ['organisations_membres', ['numero', 'denomination', 'nature', 'reference', 'siege', 'decision_adhesion']],
};
const fmtDate = (v?: string) => v && /^\d{4}-\d{2}-\d{2}$/.test(v) ? new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(v)) : v;

/** Génère les projets Word OSC de la catégorie (ZIP). Préparatoires : aucune valeur inventée, champs vides laissés à compléter. */
export const generateOscPack = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => schema.parse(d))
  .handler(async ({ data }) => {
    const pays = data.pays ?? 'CI';
    const { NATIONAL_LAW, autoActsCountry, oscTemplateAvailable } = await import('./nationalLaw');
    if (!autoActsCountry(pays)) return { ok: false as const, errors: ['Les actes automatiques des OSC de ce pays sont en préparation.'] };
    const errors = oscErrors(data);
    if (errors.length) return { ok: false as const, errors };
    const { localizeDocx } = await import('./nationalLaw.server');
    const ci = pays === 'CI'; const countryName = NATIONAL_LAW[pays]!.name;
    const { OSC_TEMPLATES } = await import('./oscTemplates.server');
    const { fillDocx, fromBase64 } = await import('./libraryPack.server');
    const { docxToPdf } = await import('./docxPdf.server');
    const PizZip = (await import('pizzip')).default;
    const lists: Record<string, Record<string, unknown>[]> = {
      fondateurs: data.fondateurs ?? [], dirigeants: data.dirigeants ?? [], commissaires: data.commissaires ?? [],
      presence: [...(data.fondateurs ?? [])].map(p => ({ nom: p.nom, qualite: 'Membre fondateur' })),
      organisations_membres: (data.organisations_membres ?? []).map(d => ({ denomination: d })),
    };
    const base: Record<string, unknown> = {
      ...data, categorie_osc: OSC_CATEGORIES[data.categorie_osc], date_agc: fmtDate(data.date_agc), date_signature: fmtDate(data.date_signature),
      pays_intervention: (data.pays_intervention ?? []).join(', '), dotation_initiale: data.dotation_initiale?.toLocaleString('fr-FR'),
      nom_signataire: data.dirigeants?.[0]?.nom, convocateur: data.fondateurs?.[0]?.nom,
      composition_executif: (data.dirigeants ?? []).map(p => p.fonction ? `${p.nom} (${p.fonction})` : p.nom).join(', '),
      fondateurs: undefined, dirigeants: undefined, commissaires: undefined, organisations_membres: undefined,
    };
    const zip = new PizZip(); const files: { code: string; name: string; missing: number }[] = [];
    for (const { code } of oscDocuments(data.categorie_osc).generate) {
      const t = OSC_TEMPLATES[code]; if (!t || !oscTemplateAvailable(code, pays)) continue;
      // Adaptation nationale (OHADA) avant remplissage ; un modèle encore propre au droit ivoirien n'est pas produit.
      const local = localizeDocx(fromBase64(t.b64), pays); if (local.residual.length) continue;
      const rows: Record<string, unknown> = {};
      const map = ROWS[code];
      if (map) lists[map[0]]!.forEach((item, i) => map[1].forEach((col, j) => { rows[`ligne_${i + 1}_${j}`] = col === 'numero' ? i + 1 : item[col]; }));
      const { content, missing } = fillDocx(local.content, { ...base, ...rows });
      const name = `PROJET_${t.file}`;
      zip.file(name, content);
      zip.file(name.replace(/\.docx$/i, '.pdf'), await docxToPdf(content, name.replace(/\.docx$/i, ''), ci ? 'Projet privé préparé par Sankofa One — pas un imprimé officiel de la DGAT' : 'Projet privé préparé par Sankofa One — pas un imprimé officiel de l’administration'));
      files.push({ code, name, missing: missing.filter(m => !m.startsWith('ligne_')).length });
    }
    zip.file('LISEZ_MOI.txt', (ci ? 'Projets privés préparés par Sankofa One (kit OSC Côte d’Ivoire 2026). Ce ne sont pas les imprimés originaux de la DGAT.\n' : `Projets privés préparés par Sankofa One, adaptés pour : ${countryName} (kit OSC OHADA 2026). Ce ne sont pas les imprimés originaux de l’administration ; la demande de déclaration se fait sur le formulaire de l’autorité nationale compétente.\n`) + 'Les champs « ____ » restent à compléter. Contrôle juridique, signatures, légalisation de la liste de présence et preuve de paiement restent obligatoires avant dépôt.\nRécépissés, attestations bancaires et décrets proviennent uniquement des autorités.\n');
    const bytes = zip.generate({ type: 'uint8array', compression: 'DEFLATE' }) as Uint8Array;
    let bin = ''; for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
    return { ok: true as const, files, zipBase64: btoa(bin) };
  });
