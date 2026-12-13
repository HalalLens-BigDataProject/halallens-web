import DashboardGallery from '../components/DashboardGallery.jsx';
import { useMemo, useState } from 'react';
import HowItWorks from '../components/HowItWorks.jsx';
import CameraModal from '../components/CameraModal.jsx';
import LensArt from '../components/LensArt.jsx';
import ProductCard from '../components/ProductCard.jsx';
import Seal from '../components/Seal.jsx';
import { fetchProducts } from '../api/products.js';
import { normalizeStatus, PRODUCT_STATUSES } from '../utils/products.js';

const kibanaUrl = import.meta.env.VITE_KIBANA_URL || 'http://localhost:5602/app/dashboards';
const EMPTY_PRODUCTS = [];
export default function SearchPage({ hidden, lang, t, onSelect, onUpload, onLive }) {
  const [query, setQuery] = useState('');
  const [result, setResult] = useState({ state: 'idle' });
  const [filter, setFilter] = useState('all');
  const [cam, setCam] = useState(false);

  const isBarcode = /^\d{8,14}$/.test(query.trim());
  const looksNumeric = /^\d+$/.test(query.trim());

  async function run(raw, selected = 'all', page = 1, navigate = false) {
    const value = String(raw).trim();
    if (!value || result.state === 'loading') return;
    const barcode = /^\d{8,14}$/.test(value);
    if (/^\d+$/.test(value) && !barcode) {
      setResult({ state: 'error', message: t.badBarcode });
      return;
    }
    setFilter(selected);
    setResult({ state: 'loading' });
    try {
      const response = await fetchProducts(value, barcode, selected, page);
      if (barcode && response.status === 404) return setResult({ state: 'success', products: [], total: 0 });
      if (!response.ok) throw new Error(t.unavailable);
      const data = await response.json();
      setResult({ state: 'success', value, barcode, page, counts:data.counts, products: barcode ? [data] : data.hits, total: barcode ? 1 : data.total });
      if (navigate) requestAnimationFrame(() => document.querySelector('.results-head')?.focus());
    } catch (error) {
      setResult({ state: 'error', message: error instanceof TypeError ? t.offline : error.message });
    }
  }

  function submit(e) {
    e.preventDefault();
    run(query);
  }

  function pick(value) {
    setQuery(value);
    run(value);
  }

  const products = result.state === 'success'
    ? result.products
    : EMPTY_PRODUCTS;
  const counts = useMemo(() => {
    if (result.counts) return result.counts;
    const c = {
      all: products.length,
      ...Object.fromEntries(PRODUCT_STATUSES.map((status) => [status, 0])),
    };
    products.forEach((p) => { c[normalizeStatus(p)] += 1; });
    return c;
  }, [products, result.counts]);
  const shown = filter === 'all' ? products : products.filter((p) => normalizeStatus(p) === filter);
  const ar = lang === 'ar';
  const pages = Math.ceil(Math.min(10000,result.total || 0)/10);
  const start = (result.page-1)*10;
  const go = page => run(result.value, filter, page, true);
  const loading = result.state === 'loading';

  return (
    <>
      <main hidden={hidden}>
        <section className="hero">
          <div className="shell hero-grid">
            <div className="hero-copy">
              <h1>{t.heroTitle}</h1>
              <p className="lead">{t.heroText}</p>

              <form className="finder" onSubmit={submit} role="search">
                <label htmlFor="q" className="sr">{t.placeholder}</label>
                <input id="q" type="text" value={query} onChange={(e) => setQuery(e.target.value)}
                  placeholder={t.placeholder} inputMode={looksNumeric ? 'numeric' : 'search'} autoComplete="off" dir="auto" />
                <button type="button" className="icon" onClick={() => setCam(true)} aria-label={t.scan} title={t.scan}>
                  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M4 8V6a2 2 0 0 1 2-2h2M16 4h2a2 2 0 0 1 2 2v2M20 16v2a2 2 0 0 1-2 2h-2M8 20H6a2 2 0 0 1-2-2v-2M7 9v6M10 9v6M13 9v6M17 9v6" />
                  </svg>
                </button>
                <button type="submit" className="go" disabled={loading || !query.trim()}>{loading ? t.searching : t.search}</button>
              </form>
              <div className="hero-actions">
                <button type="button" className="ghost hero-upload" onClick={onUpload}>
                  {lang === 'ar' ? 'رفع صورة المكونات' : 'Upload ingredient label'}
                </button>
                <button type="button" className="ghost hero-upload" onClick={onLive}>
                  {lang === 'ar' ? 'مراقبة مباشرة' : 'Live pipeline'}
                </button>
                <DashboardGallery ar={ar} />
              </div>

              <p className="detect" aria-live="polite">
                {query.trim() && <span className="pill">{isBarcode ? t.detected.barcode : t.detected.text}</span>}
              </p>

              <div className="try">
                <span>{t.tryLabel}</span>
                {['0000790110040', 'gelatin', 'E120', 'chickpeas'].map((ex) => (
                  <button key={ex} type="button" className="example" dir="ltr" onClick={() => pick(ex)}>{ex}</button>
                ))}
              </div>
            </div>
            <LensArt />
          </div>
        </section>

        <section className="shell results" aria-live="polite" aria-label={t.results}>
          {loading && <p className="notice">{t.searching}</p>}
          {result.state === 'error' && <p className="notice err">{result.message}</p>}
          {result.state === 'success' && (products.length ? (
            <>
              <div className="results-head" tabIndex={-1}>
                <div>
                  <h2>{t.results}</h2>
                  <p className="muted">{pages < 2 ? t.showing(products.length, result.total) : <><bdi dir="ltr">{start+1}–{start+products.length}</bdi> {ar?'من':'of'} {result.total}</>}</p>
                </div>
                {counts.all > 1 && (
                  <div className="filters" role="group">
                    {['all', ...PRODUCT_STATUSES].filter((k) => k === 'all' || counts[k] > 0).map((k) => (
                      <button key={k} type="button" className={'f-' + k + (filter === k ? ' on' : '')} aria-pressed={filter === k} onClick={() => run(result.value, k)}>
                        {k === 'all' ? t.all : t.verdict[k]} <span>{counts[k]}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
              <div className="grid">
                {shown.map((p, i) => <ProductCard key={p.product_id || p.barcode + '-' + i} product={p} t={t} lang={lang}
                  onDetails={(event) => onSelect(p, event.currentTarget)} />)}
              </div>
              {pages > 1 && <nav aria-label={ar?'صفحات النتائج':'Search pages'} style={{display:'flex',gap:'1rem',alignItems:'center',justifyContent:'center',flexWrap:'wrap',marginBlock:'1.5rem'}}>
                <button className="detail-button" disabled={result.page===1} onClick={()=>go(result.page-1)}>{ar?'السابق':'Previous'}</button>
                <span>{ar?'صفحة':'Page'} {result.page} {ar?'من':'of'} {pages}</span>
                <button className="detail-button" disabled={result.page===pages} onClick={()=>go(result.page+1)}>{ar?'التالي':'Next'}</button>
              </nav>}
              {result.total>10000 && <p>{ar?'ضيّقي البحث لرؤية نتائج بعد أول 10,000.':'Refine your search to see beyond the first 10,000 matches.'}</p>}
              <p className="disclaimer">{t.disclaimer}</p>
            </>
          ) : (
            <div className="empty">
              <Seal status="unknown" size={56} />
              <div><h2>{t.none}</h2><p className="muted">{t.noneHint}</p></div>
            </div>
          ))}
        </section>

        <HowItWorks t={t} />

        <section className="shell stack" aria-labelledby="stack-h">
          <div>
            <h2 id="stack-h">{t.stackTitle}</h2>
            <p>{t.stackText}</p>
            <a className="kibana" href={kibanaUrl} target="_blank" rel="noreferrer">{t.kibana}</a>
          </div>
          <ol className="pipe" dir="ltr">
            {t.stack.map((s) => <li key={s}>{s}</li>)}
          </ol>
        </section>
      </main>
      {cam && <CameraModal t={t} onClose={() => setCam(false)} onCode={(code) => { setCam(false); pick(code); }} />}
    </>
  );
}