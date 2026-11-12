import { z } from 'zod';
export const normalizePhone = (value: string) => value.replace(/[\s().-]/g, '');
/** Inscription par e-mail : prénom, nom, e-mail et mot de passe. Le numéro se relie ensuite par le code WhatsApp. */
export const signupSchema = z.object({
  firstName: z.string().trim().min(1, 'Indique ton prénom.').max(60),
  lastName: z.string().trim().min(1, 'Indique ton nom.').max(60),
  email: z.string().trim().min(1, 'Indique ton adresse e-mail.').email('Adresse e-mail invalide.').max(254),
  password: z.string().min(8, 'Le mot de passe doit contenir au moins 8 caractères.').max(128),
});
