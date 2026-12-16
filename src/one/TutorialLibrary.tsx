import { useRef, useState } from 'react';
import { Download, Play } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { appLang, L } from './appI18n';
import { tutorialVideos } from './tutorialAssets';
import { useLangRefresh } from './useUiLang';

// Owner's choice (16 Dec. 2026): the film stands alone — no feature list, steps or captions beside the player.
export function TutorialLibrary() {
  useLangRefresh();
  const [loaded, setLoaded] = useState(false);
  const [failure, setFailure] = useState(false);
  const video = useRef<HTMLVideoElement>(null);
  const lang = appLang();
  const asset = tutorialVideos[lang];
  if (!asset) return null;
  return <section className="tutorial-section tutorial-film" aria-label={L('Tutoriel vidéo complet')}>
    {loaded
      ? <video key={lang} ref={video} className="tutorial-player" controls autoPlay playsInline preload="metadata" aria-label={L('Tutoriel vidéo complet')} onError={() => setFailure(true)}><source src={asset.url} type="video/mp4" /></video>
      : <Button type="button" className="tutorial-start" onClick={() => { setFailure(false); setLoaded(true); }}><Play aria-hidden />{L('Lire le tutoriel complet')}</Button>}
    {failure && <p role="alert">{L('La vidéo ne peut pas être lue. Télécharge-la ou réessaie.')} <Button type="button" variant="outline" onClick={() => { setFailure(false); video.current?.load(); }}>{L('Réessayer')}</Button></p>}
    <Button asChild variant="outline"><a href={asset.url} download={`sankofa-one-tutoriel-complet-${lang}.mp4`}><Download size={17} aria-hidden />{L('Télécharger le tutoriel complet')}</a></Button>
  </section>;
}
