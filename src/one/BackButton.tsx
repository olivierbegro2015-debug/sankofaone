import { useEffect, useState } from 'react';
import { useRouterState } from '@tanstack/react-router';
import { ArrowLeft } from 'lucide-react';

/** Retour à la page précédente, présent sur toutes les pages sauf l'accueil. */
export function BackButton() {
  const path = useRouterState({ select: s => s.location.pathname });
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);
  // Djeli has an in-flow home link; a floating return control covers its composer on phones.
  if (!ready || path === '/' || path === '/djeli') return null;
  return <button type="button" className="one-back" aria-label="Revenir à la page précédente" onClick={() => { if (window.history.length > 1) window.history.back(); else window.location.assign('/'); }}><ArrowLeft size={16} />Retour</button>;
}
