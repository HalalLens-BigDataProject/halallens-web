import { useEffect, useState } from 'react';
import { connectProductStream } from '../api/products.js';
import { normalizeStatus } from '../utils/products.js';
import './LiveClassifications.css';

const copy = {
  en: {
    title: 'Latest classifications',
    demo: 'Demo data',
    connecting: 'Connecting…',
    connected: 'Receiving updates',
    reconnecting: 'Connection interrupted. Retrying…',
  },
  ar: {
    title: 'آخر التصنيفات',
    demo: 'بيانات تجريبية',
    connecting: 'جارٍ الاتصال…',
    connected: 'التحديثات شغّالة',
    reconnecting: 'انقطع الاتصال. جارٍ إعادة المحاولة…',
  },
};

export default function LiveClassifications({ lang, t, onSelect }) {
  const [events, setEvents] = useState([]);
  const [connection, setConnection] = useState('connecting');

  useEffect(() => {
    const source = connectProductStream();
    source.onopen = () => setConnection('connected');
    source.onerror = () => setConnection('reconnecting');
    source.addEventListener('classification', (event) => {
      const update = JSON.parse(event.data);
      setEvents((previous) => [
        update,
        ...previous.filter(({ product }) => product.barcode !== update.product.barcode),
      ].slice(0, 5));
    });

    return () => source.close();
  }, []);

  const labels = copy[lang] || copy.en;
  const isDemo = events[0]?.mode === 'demo';
  const time = new Intl.DateTimeFormat(lang, { hour: '2-digit', minute: '2-digit', second: '2-digit' });

  return (
    <section className="shell live-classifications" aria-labelledby="live-classifications-title">
      <header className="live-classifications-header">
        <h2 id="live-classifications-title">{labels.title}</h2>
        <p className="live-classifications-state" role="status" data-connected={connection === 'connected'}>
          <span className="live-classifications-dot" aria-hidden="true" />
          {labels[connection]}
          {isDemo && <><span aria-hidden="true">·</span> {labels.demo}</>}
        </p>
      </header>
      <ul className="live-classifications-list">
        {events.map(({ product, emitted_at }) => {
          const status = normalizeStatus(product);
          return (
            <li key={product.barcode}>
              <button type="button" className="live-classifications-item"
                onClick={(event) => onSelect(product, event.currentTarget)}>
                <strong><bdi>{product.product_name}</bdi></strong>
                <span className={'chip lv-' + status}>{t.verdict[status]}</span>
                <time dateTime={emitted_at}>{time.format(new Date(emitted_at))}</time>
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
