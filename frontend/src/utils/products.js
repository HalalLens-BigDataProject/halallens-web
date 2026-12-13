const ALIASES = {
  suspect: 'mushbooh',
  doubtful: 'mushbooh',
  suspicious: 'mushbooh',
  syubhah: 'mushbooh',
  not_halal: 'haram',
  non_halal: 'haram',
};

export const PRODUCT_STATUSES = ['halal', 'haram', 'mushbooh', 'needs_verification'];
export const VALID = [...PRODUCT_STATUSES, 'unknown'];

export function normalizeStatus(p) {
  const raw = String(p.halal_status || p.status || 'unknown').toLowerCase().trim();
  const s = ALIASES[raw] || raw;
  return VALID.includes(s) ? s : 'unknown';
}

export function splitIngredients(p) {
  const v = p.ingredients ?? p.ingredients_text;
  if (Array.isArray(v)) return v.map(String).map((s) => s.trim()).filter(Boolean);
  if (typeof v === 'string') return v.split(/[,;،]/).map((s) => s.trim()).filter(Boolean);
  return [];
}

export const groups = [
  ['ingredients_halal','halal'], ['ingredients_haram','haram'],
  ['ingredients_suspect','mushbooh'], ['ingredients_needs_verification','needs_verification'],
  ['unknown_ingredients','unknown'],
];

export function analyse(product) {
  const status = normalizeStatus(product);
  const list = splitIngredients(product);
  const found = new Map();
  for (const [field, level] of groups.slice(1)) {
    for (const name of splitIngredients({ingredients:product[field]})) {
      found.set(name.toLowerCase(), {name,level});
    }
  }
  for (const f of [product.flagged_ingredients].flat().filter(Boolean)) {
    const name = typeof f === 'string' ? f : f?.name || f?.ingredient;
    if (!name) continue;
    const k = name.toLowerCase();
    const value = f.level || f.kind || f.classification || f.status;
    found.set(k,{name,level:found.get(k)?.level || normalizeStatus({status:value}),reason:f.reason});
  }
  const flags = list.map(name=>found.get(name.toLowerCase()));
  const reason = [product.reasons ?? product.reason].flat().filter(v=>typeof v==='string').join(' · ');
  return {status,list,flags,flagged:[...found.values()],reason};
}
