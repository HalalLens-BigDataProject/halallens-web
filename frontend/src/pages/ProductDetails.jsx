import React, { useEffect, useRef } from 'react';
import Seal from '../components/Seal.jsx';
import { normalizeStatus, splitIngredients } from '../utils/products.js';

export default function ProductDetails({ product, t, lang, onBack }) {
  const heading = useRef(null);
  useEffect(() => { heading.current?.focus(); }, []);
  const ar = lang === 'ar';
  const status = normalizeStatus(product);
  const ingredients = splitIngredients(product);
  const reasons = [product.reasons ?? product.reason ?? product.halal_reason ?? product.explanation]
    .flat().filter((reason) => typeof reason === 'string' && reason.trim());
  const flagged = product.flagged_ingredients ?? product.flaggedIngredients;
  const flags = Array.isArray(flagged) ? flagged.filter((flag) => typeof flag === 'string' || flag?.name) : [];

  return (
    <main className="shell detail-page">
      <button type="button" className="detail-button" onClick={onBack}>
        {ar ? 'العودة للنتائج' : 'Back to results'}
      </button>
      <article className={'card v-' + status}>
        <header className="card-top">
          <Seal status={status} />
          <div>
            <h1 tabIndex={-1} ref={heading}>{product.product_name || '—'}</h1>
            <p className="verdict">{t.verdict[status]}</p>
          </div>
        </header>
        <div className="card-body">
          {(product.brand || product.brands) && <p>{product.brand || product.brands}</p>}
          {product.barcode && <p>{t.barcode} <bdi>{product.barcode}</bdi></p>}
          <section className="why">
            <h2>{t.why}</h2>
            {reasons.length
              ? <ul>{reasons.map((reason, index) => <li key={index}>{reason}</li>)}</ul>
              : <p>{ar ? 'سبب التصنيف غير متوفر.' : 'No classification reason is available.'}</p>}
          </section>
          {flags.length > 0 && <section>
            <h2>{ar ? 'المكونات المرصودة' : 'Flagged ingredients'}</h2>
            <ul className="detail-list">{flags.map((flag, index) => (
              <li key={index}>
                <strong>{typeof flag === 'string' ? flag : flag.name}</strong>
                {flag.reason && <p>{flag.reason}</p>}
                {Array.isArray(flag.evidence) && flag.evidence.map((item, evidenceIndex) => {
                  const url = typeof item?.url === 'string' && /^https?:\/\//i.test(item.url) ? item.url : null;
                  const label = item?.title || item?.source || url;
                  return label && <p key={evidenceIndex}>{url ? <a href={url} target="_blank" rel="noreferrer">{label}</a> : label}</p>;
                })}
              </li>
            ))}</ul>
          </section>}
          <section>
            <h2>{t.ingredients}</h2>
            {ingredients.length
              ? <ul className="chips">{ingredients.map((item, index) => <li className="chip" key={index}>{item}</li>)}</ul>
              : <p>{t.noIngredients}</p>}
          </section>
        </div>
      </article>
    </main>
  );
}
