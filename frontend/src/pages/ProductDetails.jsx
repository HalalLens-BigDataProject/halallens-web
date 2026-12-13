import { useEffect, useRef } from 'react';
import Seal from '../components/Seal.jsx';
import { groups, normalizeStatus, splitIngredients } from '../utils/products.js';
import './ProductDetails.css';

const pretty = name => name.replace(/^en:/i,'').replace(/(\w)-(\w)/g,'$1 $2').replace(/^e(\d{3,4}[a-z]?)\b/i,(_,n)=>'E'+n);
const key = name => pretty(name.trim()).toLowerCase();
const values = v => [v].flat().filter(Boolean);

function breakdown(p) {
  const rows = new Map();
  function add(name, level) {
    const id = key(name);
    if (!rows.has(id)) rows.set(id,{name:pretty(name), level, notes:new Set(), refs:new Map()});
    return rows.get(id);
  }
  for (const [field,level] of groups) {
    for (const name of splitIngredients({ingredients:p[field]})) add(name,level);
  }
  for (const flag of values(p.flagged_ingredients ?? p.flaggedIngredients)) {
    const name = typeof flag === 'string' ? flag : flag.name || flag.ingredient;
    if (!name) continue;
    const row = add(name,normalizeStatus({status:flag.kind || flag.level || flag.classification || flag.status}));
    if (typeof flag.reason === 'string') row.notes.add(flag.reason.trim());
    for (const ref of values(flag.evidence)) {
      const url = /^https?:\/\//i.test(ref.url) ? ref.url : null;
      const label = ref.title || ref.source || url;
      if (label && !row.refs.has(url || label)) row.refs.set(url || label,{url,label});
    }
  }
  const general = new Set();
  for (const reason of values(p.reasons ?? p.reason ?? p.halal_reason ?? p.explanation)) {
    if (typeof reason !== 'string') continue;
    const pos = reason.indexOf(':');
    const row = pos > 0 && rows.get(key(reason.slice(0,pos)));
    if (row) row.notes.add(reason.slice(pos+1).trim());
    else if (![...rows.values()].some(r=>r.notes.has(reason.trim()))) general.add(reason.trim());
  }
  return {rows:[...rows.values()],general:[...general]};
}

export default function ProductDetails({ product, t, lang, onBack }) {
  const heading = useRef(null);
  useEffect(() => { heading.current?.focus(); }, []);
  const ar = lang === 'ar';
  const status = normalizeStatus(product);
  const list = splitIngredients(product);
  const {rows,general} = breakdown(product);
  const sections = ['haram','mushbooh','needs_verification','unknown','halal']
    .map(level=>({level,items:rows.filter(r=>r.level===level)})).filter(s=>s.items.length);
  return (
    <main className="shell detail-page">
      <button type="button" className="detail-button" onClick={onBack}>{ar?'العودة للنتائج':'Back to results'}</button>
      <article className={'card product-report v-'+status}>
        <header className="card-top">
          <Seal status={status} size={52}/>
          <div><h1 ref={heading} tabIndex={-1} dir="auto">{product.product_name || '—'}</h1>
            <strong>{t.verdict[status]}</strong></div>
        </header>
        <div className="card-body">
          <div className="meta"><bdi>{product.brand || product.brands}</bdi>
            {product.barcode && <span>{t.barcode} <bdi>{product.barcode}</bdi></span>}</div>
          <section className="why">
            <h2>{t.why}</h2>
            <p>{t.verdictNote[status]}</p>
            {sections.filter(s=>s.level===status && status!=='halal').map(s=>
              <p key={s.level}><bdi>{s.items.slice(0,3).map(i=>i.name).join(ar?'، ':', ')}</bdi>
                {s.items.length>3 && <span> +{s.items.length-3}</span>}</p>)}
          </section>
          <h2>{t.ingredients}{list.length>0 && ' · '+list.length}</h2>
          {sections.length>0 && <p className="muted">{ar?'افتحي كل فئة للاطّلاع على المكونات والأسباب والمراجع المتاحة.':'Expand a group to see ingredients, reasons and available sources.'}</p>}
          {sections.map(({level,items})=>
            <details className={'ingredient-group g-'+level} key={level}>
              <summary>{t.verdict[level]} <span>{items.length}</span></summary>
              {items.map(item=><div key={item.name} className="ingredient-entry">
                <strong dir="auto">{item.name}</strong>
                {[...item.notes].map(note=><p dir="auto" key={note}>{note}</p>)}
                {[...item.refs.values()].map(({url,label})=>url
                  ? <a key={url} href={url} target="_blank" rel="noreferrer" dir="auto">{label} ↗</a>
                  : <span key={label}>{label}</span>)}
              </div>)}
            </details>)}
          {list.length>0 ? <details><summary>{ar?'قائمة المكونات بالترتيب الأصلي':'Full ingredient list in original order'}</summary>
            <p dir="auto">{list.map(pretty).join(ar?'، ':', ')}</p></details> : <p>{t.noIngredients}</p>}
          {general.length>0 && <details><summary>{ar?'ملاحظات التصنيف':'Classification notes'}</summary>
            {general.map(note=><p key={note} dir="auto">{note}</p>)}</details>}
          <p className="muted">{t.disclaimer}</p>
        </div>
      </article>
    </main>
  );
}
