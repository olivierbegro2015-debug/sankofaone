# Cahier IA — lot 0 : inventaire des appels IA (20 nov. 2026)
Point de départ sauvegardé : commit 08f0aca4.

| Fonction | Où | Limite journalière | Droits client (lot 1) |
|---|---|---|---|
| Djeli écrit (assistant) | assistant.functions.ts | 60 / compte | questions |
| Djeli voix (lecture audio) | assistant.functions.ts | 60 / compte (même compteur) | questions (minutes de voix : lot 2) |
| Voix natives | nativeVoice.functions.ts | 60 / compte | questions |
| Lecture CNI / passeport | identity.functions.ts | 15 / compte | pièces (dossier d'abord) |
| Lecture facture CIE / SODECI | utilityBill.functions.ts | 15 / compte | pièces (dossier d'abord) |
| Lecture de reçus | receipt.functions.ts | 40 / compte | pièces |
| Revue de contrat | engineRecords.server.ts | 10 / compte | contrat (PME seulement) |
| Traductions demandées par un client | translate.functions.ts, assistant.functions.ts | 20 / compte | traductions |
| Traductions de la plateforme | aiBudget.server.ts | 400 / jour pour toute la plateforme | hors droits client |
| Pré-contrôle des projets Word (équipe) | engineAdmin.server.ts | 40 / agent | hors droits client |
| Guide e-Entreprenant public | eEntreprenantGuide.functions.ts | 20 / adresse, 3 000 / jour | hors droits client |

Toujours vrai : code de connexion exigé avant tout appel, compteur réservé avant l'appel, l'IA ne signe, ne paie et ne dépose rien.
