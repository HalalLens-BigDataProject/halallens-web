const key = s => String(s).trim().toLowerCase().replace(/^en:/,'').replace(/^e[ -]+(?=\d)/,'e');

// Apply the same product status priority as the V5 Spark classifier.
function productVerdict(items) {
  const byStatus = { haram: [], mushbooh: [], needs_verification: [] };
  for (const { name, status } of items) {
    if (status === 'halal') continue;
    const group = status === 'haram' || status === 'mushbooh' ? status : 'needs_verification';
    byStatus[group].push(name);
  }
  for (const [status, ingredients] of Object.entries(byStatus)) {
    if (ingredients.length) return { status, ingredients };
  }
  return { status: 'halal', ingredients: [] };
}

module.exports = es => async (req,res) => {
  const text = req.body?.text;
  if(typeof text !== 'string' || text.length>6000) return res.status(400).json({error:'Invalid input'});
  const names = [...new Set(text.replace(/^\s*(ingredients|المكونات)\s*[:：]/i,'').split(/[,،;؛\n]+/).map(key).filter(Boolean))];
  if(!names.length || names.length>100) return res.status(400).json({error:'Enter 1–100 ingredients'});
  const fields = ['ingredient_name','aliases','e_numbers'];
  try {
    const data = await es.search({
      index: process.env.KB_INDEX || 'knowledge-base-v5', size: 500, track_total_hits:true,
      query:{bool:{minimum_should_match:1,should:fields.map(field=>({terms:{[field]:names}}))}}
    });
    if(data.hits.total.value>500 || data.timed_out || data._shards?.failed) throw Error('Incomplete');
    const items = names.map(name=>{
      const matches = data.hits.hits.map(h=>h._source).filter(doc=>fields.some(f=>[doc[f]].flat().filter(Boolean).some(v=>key(v)===name)));
      if(matches.length!==1) return {name,status:matches.length?'needs_verification':'unknown'};
      const doc=matches[0];
      const status=String(doc.classification||'unknown').toLowerCase();
      return {name,status:status==='suspect'?'mushbooh':status==='halal'&&doc.requires_verification?'needs_verification':status,
        reason:doc.reason,evidence:doc.evidence,canonical:doc.ingredient_name};
    });
    res.json({ items, verdict: productVerdict(items) });
  } catch { res.status(503).json({error:'Knowledge base unavailable or incomplete'}); }
};
