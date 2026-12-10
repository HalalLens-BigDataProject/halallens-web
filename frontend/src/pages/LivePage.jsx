import React, { useEffect, useRef, useState } from 'react';
import { fetchLive } from '../api/live.js';
import { normalizeStatus, VALID as STATUSES } from '../utils/products.js';
import './LivePage.css';

const POLL_MS = 3000;

const TEXT = {
  en: {
    title: 'Live pipeline',
    sub: 'Refreshes every 3 seconds from Elasticsearch.',
    live: 'Live', paused: 'Paused', offline: 'Reconnecting…',
    updated: 'Updated', pause: 'Pause', resume: 'Resume',
    kTotal: 'Products processed', kSpeed: 'Rows per second', kBatch: 'Last batch', kShare: 'Haram + mushbooh share',
    rows: 'rows',
    distTitle: 'Classification so far',
    latestTitle: 'Latest classified products', noProducts: 'No products yet.',
    flaggedTitle: 'Top flagged ingredients', window: 'Latest 5-minute window',
    noFlagged: 'No window results yet. They appear once the windowed Spark query has closed a window.',
    speedTitle: 'Pipeline throughput', input: 'Input', processed: 'Processed',
    noMetrics: 'No metrics yet. They appear once pipeline-metrics receives data.',
    needMore: 'Waiting for more batches…',
    unavailable: 'Data unavailable for this section.',
  },
  ar: {
    title: 'مراقبة مباشرة',
    sub: 'يتحدّث كل 3 ثوانٍ من Elasticsearch.',
    live: 'مباشر', paused: 'متوقف مؤقتًا', offline: 'جارٍ إعادة الاتصال…',
    updated: 'آخر تحديث', pause: 'إيقاف مؤقت', resume: 'متابعة',
    kTotal: 'المنتجات المعالجة', kSpeed: 'صفوف في الثانية', kBatch: 'آخر دفعة', kShare: 'نسبة حرام + مشبوه',
    rows: 'صف',
    distTitle: 'التصنيفات حتى الآن',
    latestTitle: 'آخر المنتجات المصنّفة', noProducts: 'لا توجد منتجات بعد.',
    flaggedTitle: 'أكثر المكونات المرصودة', window: 'آخر نافذة مدتها 5 دقائق',
    noFlagged: 'لا توجد نتائج نوافذ بعد. تظهر عندما يغلق استعلام Spark نافذة.',
    speedTitle: 'سرعة المعالجة', input: 'المُدخل', processed: 'المُعالَج',
    noMetrics: 'لا توجد قياسات بعد. تظهر عندما يصل pipeline-metrics بيانات.',
    needMore: 'بانتظار دفعات أكثر…',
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
  const max = Math.max(1, ...rows.flatMap((r) => keys.map((k) => Number(r[k]) || 0)));
  const x = (i) => pad + (i * (w - 2 * pad)) / (rows.length - 1);
  const y = (v) => h - pad - (v / max) * (h - 2 * pad);

  return (
    <svg viewBox={`0 0 ${w} ${h}`} role="img" aria-label={label}>
      <line x1={pad} x2={w - pad} y1={h - pad} y2={h - pad} className="spark-axis" />
      {keys.map((k, idx) => (
        <polyline key={k} className={'spark s' + idx}
          points={rows.map((r, i) => `${x(i)},${y(Number(r[k]) || 0)}`).join(' ')} />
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
          setFresh(before ? new Set(keys.filter((k) => !before.has(k))) : new Set());
          seen.current = new Set(keys);
          setSnap(data);
          setOnline(true);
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
  const metrics = snap?.metrics || [];
  const lastMetric = metrics.length ? metrics[metrics.length - 1] : null;
  const flagged = snap?.flagged;
  const topCount = Math.max(1, ...(flagged?.items || []).map((i) => i.count || 0));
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

      <section className="live-kpis">
        <div className="live-panel live-kpi">
          <span className="muted">{L.kTotal}</span>
          <strong>{num(total)}</strong>
        </div>
        <div className="live-panel live-kpi">
          <span className="muted">{L.kSpeed}</span>
          <strong>{lastMetric ? num(Math.round(Number(lastMetric.processed_rows_per_second))) : '—'}</strong>
        </div>
        <div className="live-panel live-kpi">
          <span className="muted">{L.kBatch}</span>
          <strong>{lastMetric ? '#' + lastMetric.batch_id : '—'}</strong>
          {lastMetric && <span className="muted">{num(lastMetric.num_input_rows)} {L.rows}</span>}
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
        </section>
      </div>

      <section className="live-panel">
        <h2>{L.speedTitle}</h2>
        {metrics.length >= 2 ? (
          <div className="spark-wrap">
            <Sparkline rows={metrics} keys={['input_rows_per_second', 'processed_rows_per_second']} label={L.speedTitle} />
            <ul className="live-legend">
              <li><i className="sw s0" aria-hidden="true" />{L.input}</li>
              <li><i className="sw s1" aria-hidden="true" />{L.processed}</li>
            </ul>
          </div>
        ) : <p className="live-note">{snap ? (metrics.length ? L.needMore : L.noMetrics) : '…'}</p>}
      </section>
    </main>
  );
}