import { useEffect, useRef, useState } from 'react';
import { fetchLive } from '../api/live.js';
import { normalizeStatus, PRODUCT_STATUSES } from '../utils/products.js';
import './LivePage.css';

const POLL_MS = 3000;
const RECENT_ACTIVITY_MS = 60_000;

const TEXT = {
  en: {
    title: 'Live pipeline',
    sub: 'Refreshes every 3 seconds from Elasticsearch.',
    live: 'API connected',
    connecting: 'Connecting…',
    streaming: 'Live classification',
    active: 'Recent activity',
    idle: 'Idle',
    noData: 'No live data',
    processed: 'Processed events',
    classified: 'Classified events',
    indexed: 'Indexed events',
    candidates: 'Candidate queries',
    falsePositives: 'Bloom false positives',
    lookupReduction: 'Lookup reduction',
    falsePositiveRate: 'False positive rate',
    batches: 'Completed batches',
    lastActivity: 'Last activity',
    batch: 'Batch',
    duration: 'Duration',
    rate: 'Events/s',
    recent: 'Recent micro-batches',
    historical: 'Historical benchmark',
    paused: 'Paused',
    offline: 'Disconnected',
    updated: 'Updated',
    pause: 'Pause',
    resume: 'Resume',
    kTotal: 'Unique indexed products',
    exactLookups: 'Exact lookups',
    avoidedLookups: 'Avoided lookups',
    kShare: 'Haram + mushbooh share',
    distTitle: 'Indexed product classifications',
    latestTitle: 'Latest classified products',
    noProducts: 'No products yet.',
    flaggedTitle: 'Top flagged ingredients',
    window: 'Latest 5-minute window',
    haramTitle: 'Top Haram Ingredients',
    noHaram: 'No haram ingredients recorded in this window.',
    noFlagged: 'No window results yet. They appear once the windowed Spark query has closed a window.',
    unavailable: 'Data unavailable for this section.',
  },
  ar: {
    title: 'مراقبة مباشرة',
    sub: 'يتحدّث كل 3 ثوانٍ من Elasticsearch.',
    live: 'اتصال الويب متاح',
    connecting: 'جارٍ الاتصال…',
    streaming: 'التصنيف بالبث المباشر',
    active: 'نشاط حديث',
    idle: 'خامل',
    noData: 'لا توجد بيانات بث',
    processed: 'الأحداث المعالَجة',
    classified: 'الأحداث المصنّفة',
    indexed: 'الأحداث المفهرسة',
    candidates: 'عمليات البحث المرشّحة',
    falsePositives: 'إيجابيات Bloom الكاذبة',
    lookupReduction: 'خفض عمليات البحث',
    falsePositiveRate: 'معدل الإيجابيات الكاذبة',
    batches: 'الدفعات المكتملة',
    lastActivity: 'آخر نشاط',
    batch: 'الدفعة',
    duration: 'المدّة',
    rate: 'أحداث/ثانية',
    recent: 'الدفعات الأخيرة',
    historical: 'نتائج التجربة التاريخية',
    paused: 'متوقف مؤقتًا',
    offline: 'الاتصال منقطع',
    updated: 'آخر تحديث',
    pause: 'إيقاف مؤقت',
    resume: 'متابعة',
    kTotal: 'المنتجات الفريدة المفهرسة',
    exactLookups: 'عمليات البحث الفعلية',
    avoidedLookups: 'عمليات البحث التي تم تجنّبها',
    kShare: 'نسبة حرام + مشبوه',
    distTitle: 'تصنيفات المنتجات المفهرسة',
    latestTitle: 'آخر المنتجات المصنّفة',
    noProducts: 'لا توجد منتجات بعد.',
    flaggedTitle: 'أكثر المكونات المرصودة',
    window: 'آخر نافذة مدتها 5 دقائق',
    haramTitle: 'أكثر المكوّنات الحرام تكرارًا',
    noHaram: 'لا توجد مكوّنات مصنّفة حرام في هذه النافذة.',
    noFlagged: 'لا توجد نتائج نوافذ بعد. تظهر عندما يغلق استعلام Spark نافذة.',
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

function formatted(value, suffix = '') {
  return Number.isFinite(value) ? num(value) + suffix : 'N/A';
}

function StreamMetrics({ stream, checkedAt, online, unavailable, L }) {
  const latest = stream?.latest;
  let activity = null;
  if (online && unavailable) activity = L.unavailable;
  else if (online && stream && !latest) activity = L.noData;
  else if (online && latest) {
    const age = Date.parse(checkedAt) - Date.parse(latest.at);
    activity = age <= RECENT_ACTIVITY_MS ? L.active : L.idle;
  }
  const metrics = [
    [L.processed, stream?.processed],
    [L.classified, stream?.classified],
    [L.indexed, stream?.indexed],
    [L.candidates, stream?.candidates],
    [L.exactLookups, stream?.exact],
    [L.avoidedLookups, stream?.avoided],
    [L.falsePositives, stream?.falsePositives],
    [L.lookupReduction, stream?.lookupReduction, '%'],
    [L.falsePositiveRate, stream?.falsePositiveRate, '%'],
    [L.batches, stream?.batches],
  ];

  return (
    <section className="live-panel">
      <h2>{L.streaming}</h2>
      {activity && <p role="status">{activity}</p>}
      {stream?.runId && <p className="live-sub">Run ID <bdi>{stream.runId}</bdi></p>}
      {latest && (
        <>
          <div className="live-kpis">
            {metrics.map(([label, value, suffix]) => (
              <div className="live-panel live-kpi" key={label}>
                <span className="muted">{label}</span>
                <strong>{formatted(value, suffix)}</strong>
              </div>
            ))}
          </div>
          <p>
            {L.lastActivity} <bdi>{new Date(latest.at).toLocaleString()}</bdi>
            {' · '}{L.batch} #{latest.id}
            {' · '}{L.duration} <bdi>{formatted(latest.durationMs, ' ms')}</bdi>
            {' · '}{L.rate} <bdi>{formatted(latest.rate)}</bdi>
          </p>
          <details>
            <summary>{L.recent}</summary>
            <ol className="live-list">
              {[...stream.recent].reverse().map((batch) => (
                <li key={batch.id + '|' + batch.at}>
                  <span>{L.batch} #{batch.id} · <bdi>{clock(batch.at)}</bdi></span>
                  <span>{L.processed} {num(batch.products)} · {L.rate} {num(batch.rate)}</span>
                </li>
              ))}
            </ol>
          </details>
        </>
      )}
    </section>
  );
}

export default function LivePage({ lang, t, onBack }) {
  const L = TEXT[lang === 'ar' ? 'ar' : 'en'];
  const heading = useRef(null);
  const seen = useRef(null);
  const [paused, setPaused] = useState(false);
  const [online, setOnline] = useState(null);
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
          if (data.products) {
            const keys = data.products.latest.map(productKey);
            const before = seen.current;
            setFresh(before ? new Set(keys.filter((key) => !before.has(key))) : new Set());
            seen.current = new Set(keys);
          }
          setSnap((previous) => ({
            ...data,
            products: data.errors?.products ? previous?.products : data.products,
            flagged: data.errors?.flagged ? previous?.flagged : data.flagged,
            bloom: data.errors?.metrics ? previous?.bloom : data.bloom,
            stream: data.errors?.stream ? previous?.stream : data.stream,
          }));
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
  const bloom = snap?.bloom;
  const flagged = snap?.flagged;
  const topCount = Math.max(1, ...(flagged?.items || []).map((item) => item.count || 0));
  const haramItems = flagged?.haramItems ?? [];
  const topHaramCount = Math.max(1, ...haramItems.map((item) => item.count));
  const connection = online === null ? 'connecting' : online ? 'live' : 'offline';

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
          <span className={'live-state ' + connection} role="status"><i aria-hidden="true" />{L[connection]}</span>
          {paused && <span>{L.paused}</span>}
          {snap && <span className="muted">{L.updated} {clock(snap.updated_at)}</span>}
          <button type="button" className="detail-button" onClick={() => setPaused((p) => !p)}>
            {paused ? L.resume : L.pause}
          </button>
        </div>
      </header>

      {snap && Object.keys(snap.errors || {}).length > 0 && <p role="alert">{L.unavailable} {Object.keys(snap.errors).join(', ')}</p>}
      <StreamMetrics stream={snap?.stream} checkedAt={snap?.updated_at} online={online}
        unavailable={snap?.errors?.stream} L={L} />
      {products?.latest?.[0]?.event_time && <p>{lang === 'ar' ? 'آخر حدث منتج' : 'Latest product event'} · {new Date(products.latest[0].event_time).toLocaleString()}</p>}
      <section className="live-kpis">
        <div className="live-panel live-kpi">
          <span className="muted">{L.kTotal}</span>
          <strong>{num(total)}</strong>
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
              {PRODUCT_STATUSES.filter((s) => byStatus[s]).map((s) => (
                <span key={s} className={'seg v-' + s} style={{ flexGrow: byStatus[s] }} title={t.verdict[s] + ': ' + byStatus[s]} />
              ))}
            </div>
            <ul className="live-legend">
              {PRODUCT_STATUSES.map((s) => (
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
                  <li key={item.ingredient}>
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
              {haramItems.length ? (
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

      {bloom && (
        <section className="live-panel">
          <h2>{L.historical} · <bdi>{bloom.runId}</bdi></h2>
          <div className="live-legend">
            <span>{L.kTotal} <b>{num(bloom.products)}</b></span>
            <span>{L.exactLookups} <b>{num(bloom.exactLookups)}</b></span>
            <span>{L.avoidedLookups} <b>{num(bloom.avoidedLookups)}</b></span>
          </div>
        </section>
      )}
    </main>
  );
}