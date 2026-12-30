// Cahier du 17 décembre, ECO-02 : un exemple fictif, expliqué, puis l'action réelle proposée. Rien n'est enregistré.
import { useState, type FormEvent } from 'react';
import { GraduationCap } from 'lucide-react';
import { addTranslations, L } from './appI18n';
import { wholeAmount } from './wholeAmount';

addTranslations({
  'M’entraîner : la vente à crédit': ['Practise: the sale on credit', 'Treinar: a venda a crédito', 'Practicar: la venta a crédito', 'تدرّب: البيع بالدين'],
  'Exemple inventé. Rien n’est écrit dans ton carnet.': ['Made-up example. Nothing is written in your cash book.', 'Exemplo inventado. Nada é escrito no teu livro.', 'Ejemplo inventado. No se escribe nada en tu libro.', 'مثال مُتخيَّل. لا يُكتب شيء في دفترك.'],
  'Awa achète pour 10 000. Elle paie 6 000 maintenant. Combien te doit-elle ?': ['Awa buys for 10,000. She pays 6,000 now. How much does she owe you?', 'A Awa compra por 10 000. Paga 6 000 agora. Quanto te deve?', 'Awa compra por 10 000. Paga 6 000 ahora. ¿Cuánto te debe?', 'تشتري آوا بمبلغ 10 000 وتدفع الآن 6 000. كم بقي لك عندها؟'],
  'Ta réponse': ['Your answer', 'A tua resposta', 'Tu respuesta', 'جوابك'],
  'Vérifier': ['Check', 'Verificar', 'Comprobar', 'تحقّق'],
  'Oui : 10 000 − 6 000 = 4 000. Awa te doit 4 000.': ['Yes: 10,000 − 6,000 = 4,000. Awa owes you 4,000.', 'Sim: 10 000 − 6 000 = 4 000. A Awa deve-te 4 000.', 'Sí: 10 000 − 6 000 = 4 000. Awa te debe 4 000.', 'نعم: 10 000 − 6 000 = 4 000. آوا مدينة لك بمبلغ 4 000.'],
  'Pas encore. Enlève ce qu’elle a payé du prix : 10 000 − 6 000.': ['Not yet. Take what she paid from the price: 10,000 − 6,000.', 'Ainda não. Tira do preço o que ela pagou: 10 000 − 6 000.', 'Todavía no. Resta del precio lo que pagó: 10 000 − 6 000.', 'ليس بعد. اطرح ما دفعته من الثمن: 10 000 − 6 000.'],
  'Noter une vraie vente': ['Record a real sale', 'Registar uma venda real', 'Anotar una venta real', 'سجّل بيعًا حقيقيًا'],
  'Tu verras la vente avant de l’enregistrer.': ['You will see the sale before saving it.', 'Vês a venda antes de a guardar.', 'Verás la venta antes de guardarla.', 'سترى عملية البيع قبل حفظها.'],
});

export const EXERCISE_DUE = 10_000 - 6_000;

export function CreditExercise({ onRealSale }: { onRealSale?: (() => void) | undefined }) {
  const [answer, setAnswer] = useState('');
  const [result, setResult] = useState<'right' | 'wrong' | null>(null);
  const check = (e: FormEvent) => { e.preventDefault(); setResult(Number(wholeAmount(answer) ?? NaN) === EXERCISE_DUE ? 'right' : 'wrong'); };
  return <details className="c5-advanced cn-exercise">
    <summary><GraduationCap size={17} aria-hidden /> {L('M’entraîner : la vente à crédit')}</summary>
    <p className="cn-hint">{L('Exemple inventé. Rien n’est écrit dans ton carnet.')}</p>
    <form onSubmit={check} noValidate>
      <label>{L('Awa achète pour 10 000. Elle paie 6 000 maintenant. Combien te doit-elle ?')}
        <input inputMode="numeric" aria-label={L('Ta réponse')} value={answer} onChange={e => { setAnswer(e.target.value); setResult(null); }} />
      </label>
      <button type="submit" className="c5-btn secondary small" disabled={!answer.trim()}>{L('Vérifier')}</button>
    </form>
    <p role="status" aria-live="polite" className={result === 'right' ? 'c5-note ok' : 'cn-hint'}>
      {result === 'right' ? L('Oui : 10 000 − 6 000 = 4 000. Awa te doit 4 000.') : result === 'wrong' ? L('Pas encore. Enlève ce qu’elle a payé du prix : 10 000 − 6 000.') : ''}
    </p>
    {result === 'right' && onRealSale && <><button type="button" className="c5-btn small" onClick={onRealSale}>{L('Noter une vraie vente')}</button><p className="cn-hint">{L('Tu verras la vente avant de l’enregistrer.')}</p></>}
  </details>;
}
