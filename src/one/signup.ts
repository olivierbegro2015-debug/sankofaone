import { z } from 'zod';
export const normalizePhone = (value: string) => value.replace(/[\s().-]/g, '');
export const signupSchema = z.object({
  firstName: z.string().trim().min(1, 'Indique ton prénom.').max(60),
  lastName: z.string().trim().min(1, 'Indique ton nom.').max(60),
  email: z.union([z.literal(''), z.string().trim().email('Adresse e-mail invalide.').max(254)]),
  phone: z.union([z.literal(''), z.string().transform(normalizePhone).pipe(z.string().regex(/^\+[1-9]\d{7,14}$/, 'Indique le téléphone avec son indicatif, par exemple +225.'))]),
  password: z.string().min(8, 'Le mot de passe doit contenir au moins 8 caractères.').max(128),
}).refine(d => Boolean(d.email || d.phone), { message: 'Indique une adresse e-mail ou un numéro de téléphone.', path: ['email'] });