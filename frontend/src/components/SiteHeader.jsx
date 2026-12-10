import React from 'react';
import { THEMES } from '../config/preferences.js';

export default function SiteHeader({ lang, setLang, theme, setTheme, t }) {
  return (
      <header className="top">
        <div className="shell bar">
          <a className="brand" href="/" aria-label="HalalLens">
            <svg width="26" height="26" viewBox="0 0 32 32" aria-hidden="true"><circle cx="16" cy="16" r="13" className="b-ring" /><circle cx="16" cy="16" r="6" className="b-core" /></svg>
            <span>Halal<b>Lens</b></span>
          </a>
          <div className="tools">
            <div className="themes" role="group" aria-label={t.theme}>
              {THEMES.map((th) => (
                <button key={th.id} type="button" className={'swatch' + (theme === th.id ? ' on' : '')}
                  style={{ '--a': th.swatch[0], '--b': th.swatch[1] }}
                  aria-label={th.name[lang]} aria-pressed={theme === th.id} title={th.name[lang]}
                  onClick={() => setTheme(th.id)} />
              ))}
            </div>
            <button type="button" className="ghost" onClick={() => setLang(lang === 'en' ? 'ar' : 'en')}>{t.language}</button>
          </div>
        </div>
      </header>
  );
}
