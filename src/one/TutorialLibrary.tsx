import { useRef, useState } from 'react';
import { Download, Play, Search } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { appLang, L } from './appI18n';
import { WA_LANGS } from './whatsappTransactionCatalog';
import catalogue from './tutorialCatalogue.json';
import simulator from '@/assets/tutorials/tutoriels-simulator-2026-12-11-v2.mp4.asset.json';
import formalization from '@/assets/tutorials/tutoriels-formalization-2026-12-11-v2.mp4.asset.json';
import business from '@/assets/tutorials/tutoriels-business-2026-12-11-v2.mp4.asset.json';
import legal from '@/assets/tutorials/tutoriels-legal-2026-12-11-v2.mp4.asset.json';
import funding from '@/assets/tutorials/tutoriels-funding-2026-12-11-v2.mp4.asset.json';
import help from '@/assets/tutorials/tutoriels-help-2026-12-11-v2.mp4.asset.json';
import team from '@/assets/tutorials/tutoriels-team-2026-12-11-v2.mp4.asset.json';

const assets: Record<string, { url: string }> = { simulator, formalization, business, legal, funding, help, team };
const time = (value: number) => `${Math.floor(value / 60)}:${String(value % 60).padStart(2, '0')}`;

export function TutorialLibrary() {
  const [group, setGroup] = useState('formalization');
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState('create');
  const [loaded, setLoaded] = useState(false);
  const [failure, setFailure] = useState(false);
  const video = useRef<HTMLVideoElement>(null);
  const pendingTime = useRef(0);
  const langIndex = WA_LANGS.indexOf(appLang());
  const label = (labels: string[]) => labels[langIndex] ?? labels[0] ?? '';
  const current = catalogue.items.find(item => item.id === selected);
  const asset = assets[group];
  const search = query.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase().trim();
  const items = catalogue.items.filter(item => (!search ? item.group === group : item.labels.some(text => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase().includes(search))));
  const seek = (seconds: number) => {
    pendingTime.current = seconds;
    if (!video.current) return;
    video.current.currentTime = seconds;
    void video.current.play().catch(() => {});
  };
  const choose = (item: (typeof catalogue.items)[number]) => {
    const same = item.group === group;
    setSelected(item.id); setGroup(item.group); setLoaded(true); setFailure(false);
    pendingTime.current = item.start;
    if (same && loaded) seek(item.start);
  };
  const changeGroup = (id: string) => {
    const first = catalogue.items.find(item => item.group === id);
    if (!first) return;
    setGroup(id); setSelected(first.id); setQuery(''); setLoaded(false); setFailure(false);
    pendingTime.current = 0;
  };
  return <section className="tutorial-section" aria-label={L('Fonctionnalité par fonctionnalité')}>
    <h2>{L('Fonctionnalité par fonctionnalité')}</h2>
    <p className="tutorial-meta">{L('61 fonctionnalités · 7 vidéos · Français')} · {L('Musique et textes à l’écran · sans narration')}</p>
    <label className="tutorial-search"><Search size={18} aria-hidden /><input type="search" value={query} onChange={e => setQuery(e.target.value)} placeholder={L('Rechercher une fonctionnalité')} aria-label={L('Rechercher une fonctionnalité')} /></label>
    <div className="tutorial-families" role="group" aria-label={L('Services')}>
      {catalogue.groups.map(g => <Button key={g.id} type="button" variant={g.id === group ? 'default' : 'outline'} aria-pressed={g.id === group} onClick={() => changeGroup(g.id)}>{label(g.labels)}</Button>)}
    </div>
    <div className="tutorial-library">
      <div className="tutorial-chapters" aria-label={L('Fonctionnalités')}>
        {items.map(item => <Button key={item.id} type="button" variant="ghost" className="tutorial-chapter" aria-pressed={item.id === selected} onClick={() => choose(item)}><Play size={15} aria-hidden /><span>{label(item.labels)}</span><small>{time(item.start)}</small></Button>)}
        {!items.length && <p role="status">{L('Aucune fonctionnalité trouvée.')}</p>}
      </div>
      <div className="tutorial-detail">
        <h3>{current ? label(current.labels) : ''}</h3>
        {loaded && asset ? <video key={group} ref={video} className="tutorial-player" controls playsInline preload="metadata" aria-label={L('Vidéo de la fonctionnalité')} onLoadedMetadata={() => seek(pendingTime.current)} onError={() => setFailure(true)}><source src={asset.url} type="video/mp4" /></video>
          : <Button type="button" className="tutorial-start" onClick={() => { setLoaded(true); pendingTime.current = current?.start ?? 0; }}><Play aria-hidden />{L('Lire cette fonctionnalité')}</Button>}
        {failure && <p role="alert">{L('La vidéo ne peut pas être lue. Télécharge-la ou réessaie.')} <Button type="button" variant="outline" onClick={() => { setFailure(false); video.current?.load(); }}>{L('Réessayer')}</Button></p>}
        <p className="tutorial-meta">{L('Étapes et vidéos en français. Les titres suivent la langue choisie.')}</p>
        <ol className="tutorial-instructions" lang="fr">{current?.steps.map(step => <li key={step}>{step}</li>)}</ol>
        <p className="tutorial-meta" lang="fr">{current?.condition}</p>
        {asset && <Button asChild variant="outline"><a href={asset.url} download={`sankofa-one-${group}.mp4`}><Download size={17} aria-hidden />{L('Télécharger cette vidéo')}</a></Button>}
      </div>
    </div>
  </section>;
}