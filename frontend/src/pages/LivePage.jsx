import { useEffect, useRef, useState } from 'react';
import { fetchLive } from '../api/live.js';
import { normalizeStatus, VALID as STATUSES } from '../utils/products.js';
import './LivePage.css';

const POLL_MS = 3000;

const TEXT = {
  en: {
    title: 'Live pipeline',
    sub: 'Refreshes every 3 seconds from Elasticsearch.',
    live: 'Connected',
    paused: 'Paused',
    offline: 'Reconnecting…',
    updated: 'Updated',
    pause: 'Pause',
    resume: 'Resume',
    kTotal: 'Indexed products',
    exactLookups: 'Exact lookups',
    avoidedLookups: 'Avoided lookups',
    kShare: 'Haram + mushbooh share',
    distTitle: 'Classification so far',
    latestTitle: 'Latest classified products',
    noProducts: 'No products yet.',
    flaggedTitle: 'Top flagged ingredients',
    window: 'Latest 5-minute window',
    haramTitle: 'Top Haram Ingredients',
    noHaram: 'No haram ingredients recorded in this window.',
    noFlagged: 'No window results yet. They appear once the windowed Spark query has closed a window.',
    bloomTitle: 'Bloom Lookups Over Time',
    noBloom: 'No Bloom lookup data available yet.',
    needMore: 'One snapshot recorded. A trend requires at least two.',
    unavailable: 'Data unavailable for this section.',
  },
  ar: {
    title: 'مراقبة مباشرة',
    sub: 'يتحدّث كل 3 ثوانٍ من Elasticsearch.',
    live: 'متصل',
    paused: 'متوقف مؤقتًا',
    offline: 'جارٍ إعادة الاتصال…',
    updated: 'آخر تحديث',
    pause: 'إيقاف مؤقت',
    resume: 'متابعة',
    kTotal: 'المنتجات المفهرسة',
    exactLookups: 'عمليات البحث الفعلية',
    avoidedLookups: 'عمليات البحث التي تم تجنّبها',
    kShare: 'نسبة حرام + مشبوه',
    distTitle: 'التصنيفات حتى الآن',
    latestTitle: 'آخر المنتجات المصنّفة',
    noProducts: 'لا توجد منتجات بعد.',
    flaggedTitle: 'أكثر المكونات المرصودة',
    window: 'آخر نافذة مدتها 5 دقائق',
    haramTitle: 'أكثر المكوّنات الحرام تكرارًا',
    noHaram: 'لا توجد مكوّنات مصنّفة حرام في هذه النافذة.',
    noFlagged: 'لا توجد نتائج نوافذ بعد. تظهر عندما يغلق استعلام Spark نافذة.',
    bloomTitle: 'عمليات البحث عبر الوقت',
    noBloom: 'لا توجد بيانات Bloom بعد.',
    needMore: 'تتوفر لقطة واحدة. يحتاج الرسم إلى لقطتين على الأقل.',
    unavailable: 'البيانات غير متوفرة لهذا القسم.',
  },
};

function num(n) {
  return typeof n === 'number' && Number.isFinite(n) ? n.toLocaleString('en') : '—';
}

function clock(value) {
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? '—' : d.toLocaleTimeString('en-GB');
}

function productKey(p) {
  return p.barcode + '|' + p.event_time;
}

function Sparkline({ rows, keys, label }) {
  const w = 320;
  const h = 96;
  const pad = 6;
  const max = Math.max(1, ...rows.flatMap((row) => keys.map((key) => Number(row[key]) || 0)));
  const firstTime = Date.parse(rows[0].time);
  const duration = Date.parse(rows[rows.length - 1].time) - firstTime;

  const x = (row, index) => {
    const fraction = duration > 0
      ? (Date.parse(row.time) - firstTime) / duration
      : index / (rows.length - 1);

    return pad + fraction * (w - 2 * pad);
  };

  const y = (value) => h - pad - (value / max) * (h - 2 * pad);

  return (
    <svg viewBox={`0 0 ${w} ${h}`} role="img" aria-label={label}>
      <line x1={pad} x2={w - pad} y1={h - pad} y2={h - pad} className="spark-axis" />
      {keys.map((key, index) => (
        <polyline
          key={key}
          className={'spark s' + index}
          points={rows.map((row, i) => `${x(row, i)},${y(Number(row[key]) || 0)}`).join(' ')}
        />
      ))}
    </svg>
  );
}

export default function LivePage({ lang, t, onBack }) {
  const L = TEXT[lang === 'ar' ? 'ar' : 'en'];
  const heading = useRef(null);
  const seen = useRef(null);
  const [paused, setPaused] = useState(false);
  const [online, setOnline] = useState(true);
  const [snap, setSnap] = useState(null);
  const [fresh, setFresh] = useState(() => new Set());

  useEffect(() => { heading.current?.focus(); }, []);

  useEffect(() => {
    if (paused) return undefined;
    let cancelled = false;
    let timer;

    async function load() {
      if (!document.hidden) {
        try {
          const data = await fetchLive();
          if (cancelled) return;
          const keys = (data.products?.latest || []).map(productKey);
          const before = seen.current;
          setFresh(before ? new Set(keys.filter((key) => !before.has(key))) : new Set());
          seen.current = new Set(keys);
          setSnap(data);
          setOnline(Boolean(data.products || data.flagged || data.bloom));
        } catch {
          if (!cancelled) setOnline(false);
        }
      }
      if (!cancelled) timer = setTimeout(load, POLL_MS);
    }

    load();
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [paused]);

  const products = snap?.products;
  const byStatus = products?.byStatus || {};
  const total = products?.total ?? null;
  const share = total ? Math.round((((byStatus.haram || 0) + (byStatus.mushbooh || 0)) * 100) / total) : null;
  const bloom = snap?.bloom;
  const bloomPoints = bloom?.overTime ?? [];
  const flagged = snap?.flagged;
  const topCount = Math.max(1, ...(flagged?.items || []).map((item) => item.count || 0));
  const haramItems = flagged?.haramItems ?? [];
  const topHaramCount = Math.max(1, ...haramItems.map((item) => item.count));
  const state = paused ? 'paused' : !online ? 'offline' : 'live';

  return (
    <main className="shell detail-page live">
      <button type="button" className="detail-button" onClick={onBack}>
        {lang === 'ar' ? 'العودة للبحث' : 'Back to search'}
      </button>

      <header className="live-head">
        <div>
          <h1 ref={heading} tabIndex={-1}>{L.title}</h1>
          <p className="muted">{L.sub}</p>
        </div>
        <div className="live-tools">
          <span className={'live-state ' + state} role="status"><i aria-hidden="true" />{L[state]}</span>
          {snap && <span className="muted">{L.updated} {clock(snap.updated_at)}</span>}
          <button type="button" className="detail-button" onClick={() => setPaused((p) => !p)}>
            {paused ? L.resume : L.pause}
          </button>
        </div>
      </header>

      {snap && Object.keys(snap.errors || {}).length > 0 && <p role="alert">{L.unavailable} {Object.keys(snap.errors).join(', ')}</p>}
      {products?.latest?.[0]?.event_time && <p>{lang === 'ar' ? 'آخر حدث منتج' : 'Latest product event'} · {new Date(products.latest[0].event_time).toLocaleString()}</p>}
      <section className="live-kpis">
        <div className="live-panel live-kpi">
          <span className="muted">{L.kTotal}</span>
          <strong>{num(total)}</strong>
        </div>
        <div className="live-panel live-kpi">
          <span className="muted">{L.exactLookups}</span>
          <strong>{num(bloom?.exactLookups)}</strong>
        </div>
        <div className="live-panel live-kpi">
          <span className="muted">{L.avoidedLookups}</span>
          <strong>{num(bloom?.avoidedLookups)}</strong>
        </div>
        <div className="live-panel live-kpi">
          <span className="muted">{L.kShare}</span>
          <strong>{share === null ? '—' : share + '%'}</strong>
        </div>
      </section>

      <section className="live-panel">
        <h2>{L.distTitle}</h2>
        {products ? (
          <>
            <div className="live-bar">
              {STATUSES.filter((s) => byStatus[s]).map((s) => (
                <span key={s} className={'seg v-' + s} style={{ flexGrow: byStatus[s] }} title={t.verdict[s] + ': ' + byStatus[s]} />
              ))}
            </div>
            <ul className="live-legend">
              {STATUSES.map((s) => (
                <li key={s} className={'v-' + s}><i aria-hidden="true" />{t.verdict[s]} <b>{num(byStatus[s] || 0)}</b></li>
              ))}
            </ul>
          </>
        ) : <p className="live-note">{snap ? L.unavailable : '…'}</p>}
      </section>

      <div className="live-cols">
        <section className="live-panel">
          <h2>{L.latestTitle}</h2>
          {products?.latest?.length ? (
            <ol className="live-list">
              {products.latest.map((p) => {
                const key = productKey(p);
                const status = normalizeStatus(p);

                return (
                  <li key={key} className={'v-' + status + (fresh.has(key) ? ' is-new' : '')}>
                    <div>
                      <span className="live-name" dir="auto">{p.product_name || '—'}</span>
                      <span className="live-sub" dir="ltr">{[p.brands, p.barcode].filter(Boolean).join(' · ')}</span>
                    </div>
                    <div className="live-side">
                      <span className="live-tag">{t.verdict[status]}</span>
                      <span className="live-sub" dir="ltr">{clock(p.event_time)}</span>
                    </div>
                  </li>
                );
              })}
            </ol>
          ) : <p className="live-note">{snap ? L.noProducts : '…'}</p>}
        </section>

        <section className="live-panel">
          <h2>{L.flaggedTitle}</h2>
          {flagged?.items?.length ? (
            <>
              <p className="live-sub" dir="ltr">{L.window}: {clock(flagged.window_start)} – {clock(flagged.window_end)}</p>
              <ol className="live-flagged">
                {flagged.items.map((item) => (
                  <li key={item.ingredient} className={STATUSES.includes(item.status) ? 'v-' + item.status : ''}>
                    <span className="live-ing" dir="ltr">{item.ingredient}</span>
                    <span className="live-meter"><span style={{ '--w': Math.round(((item.count || 0) * 100) / topCount) + '%' }} /></span>
                    <b>{num(item.count)}</b>
                  </li>
                ))}
              </ol>
            </>
          ) : <p className="live-note">{snap ? L.noFlagged : '…'}</p>}

          {flagged && (
            <div className="live-haram">
              <h3>{L.haramTitle}</h3>
              {snap?.errors?.haram ? (
                <p className="live-note">{L.unavailable}</p>
              ) : haramItems.length ? (
                <ol className="live-flagged">
                  {haramItems.map((item) => (
                    <li key={item.ingredient} className="v-haram">
                      <span className="live-ing" dir="ltr">{item.ingredient}</span>
                      <span className="live-meter">
                        <span style={{ '--w': `${Math.round(item.count * 100 / topHaramCount)}%` }} />
                      </span>
                      <b>{num(item.count)}</b>
                    </li>
                  ))}
                </ol>
              ) : (
                <p className="live-note">{L.noHaram}</p>
              )}
            </div>
          )}
        </section>
      </div>

      <section className="live-panel">
        <h2>{L.bloomTitle}</h2>
        {bloomPoints.length >= 2 ? (
          <div className="spark-wrap">
            <p className="live-sub" dir="ltr">
              {clock(bloomPoints[0].time)} – {clock(bloomPoints[bloomPoints.length - 1].time)}
            </p>
            <Sparkline rows={bloomPoints} keys={['exact', 'avoided']} label={L.bloomTitle} />
            <ul className="live-legend">
              <li><i className="sw s0" aria-hidden="true" />{L.exactLookups}</li>
              <li><i className="sw s1" aria-hidden="true" />{L.avoidedLookups}</li>
            </ul>
          </div>
        ) : (
          <p className="live-note">
            {snap ? (bloomPoints.length ? L.needMore : L.noBloom) : '…'}
          </p>
        )}
      </section>
    </main>
  );
}