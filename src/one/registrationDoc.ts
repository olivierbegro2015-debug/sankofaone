// « J’ai déjà une entreprise » : name of the registration document per country. Browser-safe.
// RCCM exists only in the 17 OHADA states; elsewhere a neutral « certificat d’immatriculation » is named, never RCCM.
import { COUNTRIES } from './countries';

type Lang = 'fr' | 'en' | 'pt' | 'es' | 'ar';
const isOhada = (c: string) => !!COUNTRIES.find(x => x.code === c.toUpperCase())?.ohada;

const ADD: Record<Lang, [string, string]> = {
  fr: ['Je l’ajoute à mon compte avec son RCCM', 'Je l’ajoute à mon compte avec son certificat d’immatriculation'],
  en: ['I add it to my account with its RCCM', 'I add it to my account with its certificate of incorporation'],
  pt: ['Adiciono-a à minha conta com o seu RCCM', 'Adiciono-a à minha conta com a sua certidão de registo'],
  es: ['La añado a mi cuenta con su RCCM', 'La añado a mi cuenta con su certificado de registro'],
  ar: ['أضيفها إلى حسابي مع سجلها التجاري RCCM', 'أضيفها إلى حسابي مع شهادة تسجيلها'],
};
const SUB: Record<Lang, [string, string]> = {
  fr: ['Inscris-toi, ajoute ton entreprise et ton RCCM. L’équipe vérifie, puis c’est prêt.', 'Inscris-toi, ajoute ton entreprise et son certificat d’immatriculation. L’équipe vérifie, puis c’est prêt.'],
  en: ['Sign up, add your business and your RCCM. The team checks, then it’s ready.', 'Sign up, add your business and its certificate of incorporation. The team checks, then it’s ready.'],
  pt: ['Inscreve-te, junta a tua empresa e o teu RCCM. A equipa verifica e fica pronto.', 'Inscreve-te, junta a tua empresa e a sua certidão de registo. A equipa verifica e fica pronto.'],
  es: ['Regístrate, añade tu empresa y tu RCCM. El equipo revisa y listo.', 'Regístrate, añade tu empresa y su certificado de registro. El equipo revisa y listo.'],
  ar: ['سجّل، وأضف شركتك وسجلك التجاري RCCM. يتحقق الفريق ثم يصبح كل شيء جاهزاً.', 'سجّل، وأضف شركتك وشهادة تسجيلها. يتحقق الفريق ثم يصبح كل شيء جاهزاً.'],
};
const pick = (t: Record<Lang, [string, string]>, country: string, lang: string) => (t[lang as Lang] ?? t.fr)[isOhada(country) ? 0 : 1];
export const addWithRegistration = (country: string, lang: string) => pick(ADD, country, lang);
export const registeredSub = (country: string, lang: string) => pick(SUB, country, lang);
