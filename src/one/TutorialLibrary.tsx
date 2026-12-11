import { useEffect, useRef, useState } from 'react';
import { Download, Play, Search } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { appLang, L } from './appI18n';
import { WA_LANGS } from './whatsappTransactionCatalog';
import catalogue from './tutorialCatalogue.json';
import { loadTutorialText, type TutorialTranslation } from './tutorialText';
import { tutorialStart } from './tutorialTimeline';
import { tutorialVideos } from './tutorialAssets';
import { useLangRefresh } from './useUiLang';

const time = (value: number) => `${Math.floor(value / 60)}:${String(Math.floor(value % 60)).padStart(2, '0')}`;

export function TutorialLibrary() {
  useLangRefresh();
  const [group, setGroup] = useState('formalization');
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState('create');
  const [loaded, setLoaded] = useState(false);
  const [failure, setFailure] = useState(false);
  const video = useRef<HTMLVideoElement>(null);
  const pendingTime = useRef(0);
  const lang = appLang();
  const [texts, setTexts] = useState<{ lang: string; rows: TutorialTranslation[] } | null>(null);
  const [textFailed, setTextFailed] = useState(false);
  const [textRetry, setTextRetry] = useState(0);
  useEffect(() => { pendingTime.current = tutorialStart(selected, lang); setFailure(false); }, [lang]); // eslint-disable-line react-hooks/exhaustive-deps -- preserve the selected service when switching films
  useEffect(() => { let active = true; setTextFailed(false); void loadTutorialText(lang).then(rows => { if (active) setTexts({ lang, rows }); }).catch(() => { if (active) { setTexts(null); setTextFailed(true); } }); return () => { active = false; }; }, [lang, textRetry]);
  const langIndex = WA_LANGS.indexOf(lang);
  const label = (labels: string[]) => labels[langIndex] ?? labels[0] ?? '';
  const current = catalogue.items.find(item => item.id === selected);
  const asset = tutorialVideos[lang];
  const text = texts?.lang === lang ? texts.rows.find(item => item.id === selected) : undefined;
  const search = query.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase().trim();
  const items = catalogue.items.filter(item => (!search ? item.group === group : item.labels.some(text => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase().includes(search))));
  const seek = (seconds: number) => {
    pendingTime.current = seconds;
    if (!video.current) return;
    if (video.current.readyState > 0) video.current.currentTime = seconds;
    void video.current.play().catch(() => {});
  };
  const choose = (item: (typeof catalogue.items)[number]) => {
    setSelected(item.id); setGroup(item.group); setLoaded(true); setFailure(false);
    pendingTime.current = tutorialStart(item.id, lang);
    if (loaded) seek(pendingTime.current);
  };
  const changeGroup = (id: string) => {
    const first = catalogue.items.find(item => item.group === id);
    if (!first) return;
    setGroup(id); setQuery('');
  };
  return <section className="tutorial-section" aria-label={L('Fonctionnalité par fonctionnalité')}>
    <h2>{L('Fonctionnalité par fonctionnalité')}</h2>
    <p className="tutorial-meta">{L('61 fonctionnalités · Une seule vidéo complète')} · {lang === 'fr' ? L('Français · 4 min 58 · Voix et sous-titres') : L('Musique et textes à l’écran · sans narration')}</p>
    {lang === 'fr' && <p className="tutorial-meta">{L('Les raccourcis ouvrent la présentation du service. Les étapes détaillées restent sous la vidéo et dans le guide Word.')}</p>}
    <p className="tutorial-meta">{L('Mets la vidéo en pause pour lire chaque étape. Les chapitres servent seulement de raccourcis dans la même vidéo.')}</p>
    <label className="tutorial-search"><Search size={18} aria-hidden /><input type="search" value={query} onChange={e => setQuery(e.target.value)} placeholder={L('Rechercher une fonctionnalité')} aria-label={L('Rechercher une fonctionnalité')} /></label>
    <div className="tutorial-families" role="group" aria-label={L('Services')}>
      {catalogue.groups.map(g => <Button key={g.id} type="button" variant={g.id === group ? 'default' : 'outline'} aria-pressed={g.id === group} onClick={() => changeGroup(g.id)}>{label(g.labels)}</Button>)}
    </div>
    <div className="tutorial-library">
      <div className="tutorial-chapters" aria-label={L('Fonctionnalités')}>
        {items.map(item => <Button key={item.id} type="button" variant="ghost" className="tutorial-chapter" aria-pressed={item.id === selected} onClick={() => choose(item)}><Play size={15} aria-hidden /><span>{label(item.labels)}</span><small>{time(tutorialStart(item.id, lang))}</small></Button>)}
        {!items.length && <p role="status">{L('Aucune fonctionnalité trouvée.')}</p>}
      </div>
      <div className="tutorial-detail">
        <h3>{current ? label(current.labels) : ''}</h3>
        {loaded && asset ? <video key={lang} ref={video} className="tutorial-player" controls playsInline preload="metadata" aria-label={L('Tutoriel vidéo complet')} onLoadedMetadata={() => seek(pendingTime.current)} onTimeUpdate={e => { if (lang === 'fr') return; const at = e.currentTarget.currentTime; const found = [...catalogue.items].reverse().find(item => tutorialStart(item.id, lang) <= at); if (found && found.id !== selected) setSelected(found.id); }} onError={() => setFailure(true)}><source src={asset.url} type="video/mp4" /></video>
          : <Button type="button" className="tutorial-start" onClick={() => { pendingTime.current = 0; setLoaded(true); }}><Play aria-hidden />{L('Lire le tutoriel complet')}</Button>}
        {failure && <p role="alert">{L('La vidéo ne peut pas être lue. Télécharge-la ou réessaie.')} <Button type="button" variant="outline" onClick={() => { setFailure(false); video.current?.load(); }}>{L('Réessayer')}</Button></p>}
        <p className="tutorial-meta">{L('Vidéo, étapes et guide dans la langue choisie. Les captures restent des repères, pas une preuve d’exécution.')}</p>
        {text ? <><ol className="tutorial-instructions" lang={lang}>{text.steps.map(step => <li key={step}>{step}</li>)}</ol><p className="tutorial-meta" lang={lang}>{text.condition}</p></> : textFailed ? <div><p role="alert">{L('Chargement impossible.')}</p><Button type="button" variant="outline" onClick={() => setTextRetry(n => n + 1)}>{L('Réessayer')}</Button></div> : <p role="status">{L('Chargement des étapes…')}</p>}
        {asset && <Button asChild variant="outline"><a href={asset.url} download={`sankofa-one-tutoriel-complet-${lang}.mp4`}><Download size={17} aria-hidden />{L('Télécharger le tutoriel complet')}</a></Button>}
      </div>
    </div>
  </section>;
}