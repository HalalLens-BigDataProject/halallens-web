const HINTS = [
  { keys: ['pork', 'lard', 'bacon', 'ham ', 'swine'], level: 'haram', en: 'Pork-derived.', ar: 'مشتق من الخنزير.' },
  { keys: ['gelatin', 'gelatine'], level: 'mushbooh', en: 'Often from pork or non-zabiha beef bones and skin.', ar: 'يُستخلص غالبًا من الخنزير أو من عظام وجلود غير مذكّاة.' },
  { keys: ['alcohol', 'ethanol', 'wine', 'rum', 'whisky', 'brandy', 'beer'], level: 'haram', en: 'Contains alcohol.', ar: 'يحتوي على كحول.' },
  { keys: ['e120', 'carmine', 'cochineal'], level: 'haram', en: 'Red dye made from crushed insects.', ar: 'صبغة حمراء من حشرات مطحونة.' },
  { keys: ['e904', 'shellac'], level: 'mushbooh', en: 'Insect-derived glaze, scholars differ.', ar: 'طلاء مصدره حشري، وفيه خلاف بين العلماء.' },
  { keys: ['e441'], level: 'mushbooh', en: 'E441 is gelatin.', ar: 'E441 هو الجيلاتين.' },
  { keys: ['e471', 'e472', 'mono- and diglycerides', 'monoglycerides', 'diglycerides'], level: 'mushbooh', en: 'Fatty acids can be animal or plant based.', ar: 'الأحماض الدهنية قد تكون حيوانية أو نباتية.' },
  { keys: ['e422', 'glycerol', 'glycerin'], level: 'mushbooh', en: 'Glycerol can be animal or plant based.', ar: 'الجلسرين قد يكون حيوانيًا أو نباتيًا.' },
  { keys: ['e920', 'l-cysteine', 'cysteine'], level: 'mushbooh', en: 'May come from animal hair or feathers.', ar: 'قد يُستخلص من شعر أو ريش الحيوانات.' },
  { keys: ['rennet'], level: 'mushbooh', en: 'Animal enzyme, source must be halal.', ar: 'إنفحة حيوانية، ويجب أن يكون مصدرها حلالًا.' },
  { keys: ['vanilla extract'], level: 'mushbooh', en: 'Extracted with alcohol.', ar: 'يُستخلص باستخدام الكحول.' },
];

const ALIASES = {
  doubtful: 'mushbooh',
  suspicious: 'mushbooh',
  syubhah: 'mushbooh',
  not_halal: 'haram',
  non_halal: 'haram',
};

export const VALID = ['halal', 'haram', 'mushbooh', 'needs_verification', 'unknown'];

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

export function analyse(product, lang) {
  const status = normalizeStatus(product);
  const list = splitIngredients(product);
  const fromApi = product.flagged_ingredients || product.flaggedIngredients || [];

  const apiFlags = new Map(
    fromApi.map((f) => (
      typeof f === 'string'
        ? [f.toLowerCase(), { reason: '', level: status }]
        : [String(f.name || '').toLowerCase(), { reason: f.reason || '', level: f.level || status }]
    ))
  );

  const flags = list.map((name) => {
    const low = name.toLowerCase();
    if (apiFlags.has(low)) return { name, ...apiFlags.get(low) };

    const hint = HINTS.find((h) => h.keys.some((k) => low.includes(k.trim())));
    return hint ? { name, level: hint.level, reason: hint[lang] } : null;
  });

  const flagged = flags.filter(Boolean);
  const reason = product.reason || product.halal_reason || product.explanation || '';
  return { status, list, flags, flagged, reason };
}