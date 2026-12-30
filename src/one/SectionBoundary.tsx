// PER-05 : si un écran ne se télécharge pas (mise à jour du site, réseau coupé), le reste de l'application reste utilisable.
// Le rechargement est toujours demandé par la personne : jamais de boucle, jamais de saisie perdue sans qu'elle le sache.
import { Component, type ReactNode } from 'react';
import { L } from './appI18n';
import { reportLovableError } from '../lib/lovable-error-reporting';

export class SectionBoundary extends Component<{ resetKey: string; children: ReactNode }, { failed: boolean }> {
  override state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  override componentDidCatch(error: unknown) { console.error(error); reportLovableError(error, { boundary: 'section' }); }
  override componentDidUpdate(prev: { resetKey: string }) { if (this.state.failed && prev.resetKey !== this.props.resetKey) this.setState({ failed: false }); }
  override render() {
    if (!this.state.failed) return this.props.children;
    return <div className="one-error" role="alert">{L('Cette page ne s’est pas chargée')} <button type="button" onClick={() => window.location.reload()}>{L('Réessayer')}</button></div>;
  }
}
