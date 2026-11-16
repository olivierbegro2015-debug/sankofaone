// Omnicanal lot 2 : après la connexion, envoie une seule fois le code de la première campagne vue sur cet appareil.
// Le serveur décide (compte créé après l'arrivée, dans les 30 jours, campagne active) ; un échec réseau réessaie à la prochaine ouverture.
import { request } from './api';
import { readIntake, updateIntake } from './funnelTrack';
import { isCampaignCode } from './campaigns';

let sending = false;
export async function sendCampaignAttribution(): Promise<void> {
  if (sending) return;
  try {
    const i = readIntake();
    if (!i.campaign || !isCampaignCode(i.campaign) || typeof i.campaignAt !== 'number' || i.campaignSent) return;
    sending = true;
    await request<{ attributed: boolean; reason?: string }>('/v2/campaigns/attribute', { method: 'POST', body: JSON.stringify({ code: i.campaign, capturedAt: i.campaignAt }) });
    updateIntake({ campaignSent: true });
  } catch (e) {
    // Réponse du serveur (refus, accès limité) : c'est définitif. Coupure réseau : on réessaiera.
    const status = e && typeof e === 'object' && 'status' in e ? Number((e as { status: unknown }).status) : 0;
    if (status >= 400 && status < 500 && ![401, 408, 428, 429].includes(status)) updateIntake({ campaignSent: true });
  } finally { sending = false; }
}
