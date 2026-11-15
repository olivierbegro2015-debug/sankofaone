// Shared amount formatting (browser-safe, no imports). Each helper is one exact on-screen or printed format.

/** 25000 → "25 000 FCFA" with French digit grouping, whatever the interface language. */
export const fcfa = (n: number) => `${n.toLocaleString('fr-FR')} FCFA`;

/** 1500000 → "1 500 000": French grouping with ordinary spaces, for documents whose fonts lack narrow spaces. */
export const plainDigits = (n: number) => n.toLocaleString('fr-FR').replace(/[\u202f\u00a0]/g, ' ');
