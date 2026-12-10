import React, { useEffect, useRef, useState } from 'react';
import SiteHeader from './components/SiteHeader.jsx';
import SearchPage from './pages/SearchPage.jsx';
import UploadLabelPage from './pages/UploadLabelPage.jsx';
import ProductDetails from './pages/ProductDetails.jsx';
import LivePage from './pages/LivePage.jsx';
import { T } from './config/preferences.js';

export default function App() {
  const [lang, setLang] = useState(() => localStorage.getItem('hl-lang') || 'en');
  const [theme, setTheme] = useState(() => localStorage.getItem('hl-theme') || 'zaytoun');
  const [selected, setSelected] = useState(null);
  const [uploadOpen, setUploadOpen] = useState(false);
  const [liveOpen, setLiveOpen] = useState(false);
  const awayFromSearch = Boolean(selected) || uploadOpen || liveOpen;
  const returnTo = useRef(null);

  useEffect(() => {
    if (!awayFromSearch && returnTo.current) {
      returnTo.current.focus();
      returnTo.current = null;
    }
  }, [awayFromSearch]);
  const t = T[lang];

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.documentElement.lang = lang;
    document.documentElement.dir = t.dir;
    localStorage.setItem('hl-theme', theme);
    localStorage.setItem('hl-lang', lang);
  }, [theme, lang, t.dir]);

  function selectProduct(product, trigger) {
    returnTo.current = trigger;
    setSelected(product);
    window.scrollTo(0, 0);
  }

  function openUpload(event) {
    returnTo.current = event.currentTarget;
    setUploadOpen(true);
    window.scrollTo(0, 0);
  }

  function openLive(event) {
    returnTo.current = event.currentTarget;
    setLiveOpen(true);
    window.scrollTo(0, 0);
  }

  return (
    <>
      <SiteHeader lang={lang} setLang={setLang} theme={theme} setTheme={setTheme} t={t} />
      {selected && <ProductDetails product={selected} t={t} lang={lang} onBack={() => setSelected(null)} />}
      {uploadOpen && <UploadLabelPage lang={lang} onBack={() => setUploadOpen(false)} />}
      {liveOpen && <LivePage lang={lang} t={t} onBack={() => setLiveOpen(false)} />}
      <SearchPage hidden={awayFromSearch} lang={lang} t={t} onSelect={selectProduct} onUpload={openUpload} onLive={openLive} />
      <footer className="shell foot">HalalLens · Big Data project</footer>
    </>
  );
}
