// Demo feeder: writes fake products, pipeline metrics and 5-minute window counts to Elasticsearch,
// so the /live page moves even when Spark is not running.
//
// Run (from the backend folder):   node scripts/simulate-live.js        Stop: Ctrl + C
//
// Clean up afterwards (Kibana Dev Tools):
//   POST products/_delete_by_query               { "query": { "term": { "source": "sim" } } }
//   POST flagged-ingredients-5m/_delete_by_query { "query": { "term": { "sim": true } } }
//   POST pipeline-metrics/_delete_by_query       { "query": { "term": { "sim": true } } }
require('dotenv').config();
const { Client } = require('@elastic/elasticsearch');

const es = new Client({ node: process.env.ES_URL || 'http://localhost:9200' });
const WINDOW_MS = 5 * 60 * 1000;

const SAMPLES = [
  { name: 'Orange Juice', brands: 'Demo Farm', status: 'halal', ingredients: ['orange juice', 'vitamin c'], flagged: [] },
  { name: 'Hummus', brands: 'Demo Farm', status: 'halal', ingredients: ['chickpeas', 'tahini', 'salt'], flagged: [] },
  { name: 'Gummy Bears', brands: 'Sweetco', status: 'haram', ingredients: ['sugar', 'gelatin'], flagged: [['gelatin', 'haram']], reason: 'Gelatin of unspecified origin, possibly pork' },
  { name: 'Red Candy', brands: 'Sweetco', status: 'haram', ingredients: ['sugar', 'e120'], flagged: [['e120', 'haram']], reason: 'E120 (carmine) is made from insects' },
  { name: 'Pork Sausage', brands: 'Local Farm', status: 'haram', ingredients: ['pork', 'salt'], flagged: [['pork', 'haram']], reason: 'Contains pork' },
  { name: 'Chocolate Wafer', brands: 'Nestle', status: 'mushbooh', ingredients: ['sugar', 'e471', 'cocoa'], flagged: [['e471', 'mushbooh']], reason: 'E471 may be derived from animal fat' },
  { name: 'Cheese Spread', brands: 'Kiri', status: 'mushbooh', ingredients: ['milk', 'rennet'], flagged: [['rennet', 'mushbooh']], reason: 'Rennet may be animal-derived' },
  { name: 'Ice Cream', brands: 'Magnum', status: 'mushbooh', ingredients: ['milk', 'e471', 'e322'], flagged: [['e471', 'mushbooh'], ['e322', 'mushbooh']], reason: 'E471 and E322 may be animal-derived' },
  { name: 'Mystery Snack', brands: 'Unknown', status: 'unknown', ingredients: [], flagged: [], reason: 'No ingredient list available' },
];

let counter = 0;
let batch = 0;

function pick() {
  return SAMPLES[Math.floor(Math.random() * SAMPLES.length)];
}

async function addProduct() {
  const s = pick();
  counter += 1;
  const barcode = '99' + String(Date.now()).slice(-11);
  const now = new Date();
  await es.index({
    index: 'products',
    id: barcode,
    document: {
      barcode,
      product_name: `${s.name} (demo ${counter})`,
      brands: s.brands,
      countries: ['en:demo'],
      ingredients: s.ingredients,
      flagged_ingredients: s.flagged.map(([name, status]) => ({ name, status })),
      status: s.status,
      reasons: s.reason ? [s.reason] : [],
      source: 'sim',
      event_time: now.toISOString(),
    },
  });

  const start = Math.floor(now.getTime() / WINDOW_MS) * WINDOW_MS;
  for (const [ingredient, status] of s.flagged) {
    await es.update({
      index: 'flagged-ingredients-5m',
      id: `sim-${start}-${ingredient}`,
      script: { lang: 'painless', source: 'ctx._source.count += 1' },
      upsert: {
        window_start: new Date(start).toISOString(),
        window_end: new Date(start + WINDOW_MS).toISOString(),
        ingredient,
        status,
        count: 1,
        sim: true,
      },
      retry_on_conflict: 3,
    });
  }
  console.log(`product #${counter}: ${s.name} (${s.status})`);
}

async function addMetric() {
  batch += 1;
  const input = 20 + Math.random() * 30;
  await es.index({
    index: 'pipeline-metrics',
    document: {
      timestamp: new Date().toISOString(),
      query: 'classify',
      batch_id: batch,
      num_input_rows: Math.round(input * 6),
      input_rows_per_second: Number(input.toFixed(1)),
      processed_rows_per_second: Number((input * (0.93 + Math.random() * 0.06)).toFixed(1)),
      sim: true,
    },
  });
  console.log(`metrics batch ${batch}`);
}

async function main() {
  await es.info();
  console.log('Simulating live data. Stop with Ctrl + C.');
  console.log('Clean up later with the commands at the top of this file.');
  setInterval(() => addProduct().catch((e) => console.error('product:', e.message)), 2000);
  setInterval(() => addMetric().catch((e) => console.error('metric:', e.message)), 6000);
}

main().catch((e) => {
  console.error('Could not reach Elasticsearch:', e.message);
  process.exit(1);
});
