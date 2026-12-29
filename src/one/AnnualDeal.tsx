import type { ReactNode } from 'react';
import { L } from './appI18n';
import './offersTerms';
import './annualDeal.css';

/** The yearly offer, shown beside the monthly price: 12 months of access for the price of 10. */
export function AnnualDeal({ price, usual, children }: { price?: string | undefined; usual: string; children?: ReactNode }) {
  return <div className="annual-deal">
    <span className="annual-deal-badge">{L('2 mois offerts')}</span>
    {price && <p>{L('À l’année')} : <strong>{price}</strong></p>}
    <p className="annual-deal-usual">{L('au lieu de')} <s>{usual}</s></p>
    {children}
  </div>;
}
