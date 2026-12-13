import Seal from './Seal.jsx';
import { analyse } from '../utils/products.js';
import './ProductCard.css';

export default function ProductCard({ product, t, lang, onDetails }) {
  const { status, list, flagged } = analyse(product);
  const brand = product.brand || product.brands;
  const name = product.product_name || '—';
  const ar = lang === 'ar';
  const details = ar ? 'عرض التفاصيل' : 'View details';
  return (
    <article className={'card result-card v-' + status}>
      <header className="card-top">
        <Seal status={status} size={42} />
        <div>
          <p className="verdict">{t.verdict[status]}</p>
          <p className="verdict-note">{t.verdictNote[status]}</p>
        </div>
      </header>
      <div className="card-body">
        <h3 title={name}><bdi>{name}</bdi></h3>
        <div className="meta">
          {brand && <span title={brand}><bdi>{brand}</bdi></span>}
          {product.barcode && <span>{t.barcode} <bdi dir="ltr">{product.barcode}</bdi></span>}
        </div>
        <div className="result-counts">
          <span>{list.length ? t.ingredients + ' · ' + list.length : t.noIngredients}</span>
          {flagged.length > 0 && <span>{ar ? 'مرصودة · ' + flagged.length : t.flaggedCount(flagged.length)}</span>}
        </div>
        <button type="button" className="detail-button" aria-label={details + ' · ' + name} onClick={onDetails}>{details}</button>
      </div>
    </article>
  );
}
