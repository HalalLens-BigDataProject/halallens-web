import React, { useMemo } from 'react';
import Seal from './Seal.jsx';
import { analyse, VALID } from '../utils/products.js';

export default function ProductCard({ product, t, lang, onDetails }) {
  const { status, list, flags, flagged, reason } = useMemo(() => analyse(product, lang), [product, lang]);
  const brand = product.brand || product.brands;
  const text = reason
    || (flagged.length ? '' : status === 'halal' ? t.noReasonHalal : status === 'unknown' ? t.noReasonUnknown : '');

  return (
    <article className={'card v-' + status}>
      <header className="card-top">
        <Seal status={status} />
        <div>
          <p className="verdict">{t.verdict[status]}</p>
          <p className="verdict-note">{t.verdictNote[status]}</p>
        </div>
      </header>
      <div className="card-body">
        <h3>{product.product_name || '—'}</h3>
        <p className="meta">
          {brand && <span>{brand}</span>}
          {product.barcode && <span className="mono" dir="ltr">{t.barcode} {product.barcode}</span>}
        </p>

        {(text || flagged.length > 0) && (
          <div className="why">
            <h4>{t.why}</h4>
            {text && <p>{text}</p>}
            {flagged.length > 0 && (
              <ul>
                {flagged.map((f) => (
                  <li key={f.name} className={'lv-' + (VALID.includes(f.level) ? f.level : 'mushbooh')}>
                    <strong>{f.name}</strong>{f.reason ? ': ' + f.reason : ''}
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        <h4>{t.ingredients}{flagged.length > 0 && <span className="count">{t.flaggedCount(flagged.length)}</span>}</h4>
        {list.length ? (
          <ul className="chips">
            {list.map((name, i) => (
              <li key={name + i} className={flags[i] ? 'chip flag lv-' + (VALID.includes(flags[i].level) ? flags[i].level : 'mushbooh') : 'chip'}>{name}</li>
            ))}
          </ul>
        ) : <p className="muted">{t.noIngredients}</p>}
        <button type="button" className="detail-button" onClick={onDetails}>
          {lang === 'ar' ? 'عرض التفاصيل' : 'View details'}
        </button>
      </div>
    </article>
  );
}
