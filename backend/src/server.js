require('dotenv').config();
const express = require('express');
const cors = require('cors');
const { Client } = require('@elastic/elasticsearch');

const app = express();
app.use(cors());
app.use(express.json());

const es = new Client({
  node: process.env.ES_URL || 'http://localhost:9200',
});

const PRODUCTS_INDEX = process.env.PRODUCTS_INDEX || 'products-v4';
const SEARCH_FIELDS = ['product_name^3', 'brand^2', 'ingredients'];

function toApiProduct(product) {
  return {
    ...product,
    brands: product.brand ?? product.brands ?? null,
    status: product.halal_status?.toLowerCase() ?? product.status ?? null,
  };
}

app.get('/api/health', async (req, res) => {
  try {
    const info = await es.info();
    const count = await es.count({ index: PRODUCTS_INDEX });

    res.json({
      status: 'ok',
      elasticsearch: info.version.number,
      products: count.count,
    });
  } catch (err) {
    res.status(500).json({ status: 'error', message: err.message });
  }
});

app.get('/api/search', async (req, res) => {
  const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
  const status = typeof req.query.status === 'string'
    ? req.query.status.trim().toUpperCase()
    : '';
  const size = Math.max(1, Math.min(parseInt(req.query.size, 10) || 10, 50));

  if (!q) {
    return res.status(400).json({ error: 'Missing query parameter q' });
  }

  try {
    const filter = status ? [{ term: { halal_status: status } }] : [];

    const result = await es.search({
      index: PRODUCTS_INDEX,
      size,
      query: {
        bool: {
          must: {
            multi_match: {
              query: q,
              fields: SEARCH_FIELDS,
              fuzziness: 'AUTO',
            },
          },
          filter,
        },
      },
      highlight: {
        pre_tags: ['<mark>'],
        post_tags: ['</mark>'],
        fields: { product_name: {}, ingredients: {} },
      },
    });

    const hits = result.hits.hits.map((hit) => ({
      score: hit._score,
      ...toApiProduct(hit._source),
      highlight: hit.highlight || {},
    }));

    res.json({
      total: result.hits.total.value,
      count: hits.length,
      hits,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/products/:barcode', async (req, res) => {
  const barcode = req.params.barcode.trim();

  if (!/^\d{8,14}$/.test(barcode)) {
    return res.status(400).json({ error: 'Barcode must be 8 to 14 digits' });
  }

  try {
    const result = await es.search({
      index: PRODUCTS_INDEX,
      size: 1,
      query: { term: { barcode } },
    });

    const hit = result.hits.hits[0];

    if (!hit) {
      return res.status(404).json({ error: 'Product not found', barcode });
    }

    res.json(toApiProduct(hit._source));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Read product and window data independently so each section can load on its own.
app.get('/api/live', async (req, res) => {
  res.set('Cache-Control', 'no-store');

  const [products, flagged] = await Promise.allSettled([
    es.search({
      index: PRODUCTS_INDEX,
      size: 10,
      track_total_hits: true,
      sort: [{ event_time: { order: 'desc', unmapped_type: 'date' } }],
      _source: ['barcode', 'product_name', 'brand', 'halal_status', 'event_time'],
      aggs: {
        by_status: { terms: { field: 'halal_status', size: 10 } },
        exact_lookups: { sum: { field: 'exact_lookup_count' } },
        avoided_lookups: { sum: { field: 'avoided_lookup_count' } },
        bloom_over_time: {
          auto_date_histogram: {
            field: 'analyzed_at',
            buckets: 60,
            minimum_interval: 'minute',
          },
          aggs: {
            exact: { sum: { field: 'exact_lookup_count' } },
            avoided: { sum: { field: 'avoided_lookup_count' } },
          },
        },
      },
    }),
    es.search({
      index: 'flagged-ingredients-5m',
      size: 30,
      query: { bool: { must_not: [{ term: { kind: 'unknown' } }] } },
      sort: [
        { window_start: { order: 'desc', unmapped_type: 'date' } },
        { count: { order: 'desc', unmapped_type: 'integer' } },
      ],
    }),
  ]);

  const errors = {};
  const out = {
    updated_at: new Date().toISOString(),
    products: null,
    bloom: null,
    flagged: null,
    errors,
  };

  if (products.status === 'fulfilled') {
    const aggs = products.value.aggregations;
    const byStatus = {};

    for (const bucket of aggs.by_status.buckets) {
      byStatus[bucket.key.toLowerCase()] = bucket.doc_count;
    }

    out.products = {
      total: products.value.hits.total.value,
      byStatus,
      latest: products.value.hits.hits.map((hit) => toApiProduct(hit._source)),
    };

    out.bloom = {
      exactLookups: aggs.exact_lookups.value,
      avoidedLookups: aggs.avoided_lookups.value,
      interval: aggs.bloom_over_time.interval,
      overTime: aggs.bloom_over_time.buckets.map((bucket) => ({
        time: bucket.key_as_string,
        exact: bucket.exact.value,
        avoided: bucket.avoided.value,
      })),
    };
  } else {
    errors.products = products.reason.message;
  }

  if (flagged.status === 'fulfilled') {
    const rows = flagged.value.hits.hits.map((hit) => hit._source);

    if (rows.length) {
      const latest = rows[0];

      out.flagged = {
        window_start: latest.window_start,
        window_end: latest.window_end,
        items: rows
          .filter((row) => row.window_start === latest.window_start)
          .slice(0, 5)
          .map((row) => ({
            ingredient: row.ingredient,
            status: row.status ?? null,
            kind: row.kind ?? null,
            count: row.count,
          })),
      };

      try {
        const haram = await es.search({
          index: 'flagged-ingredients-5m',
          size: 5,
          query: {
            bool: {
              filter: [
                { term: { kind: 'haram' } },
                { term: { window_start: latest.window_start } },
              ],
            },
          },
          sort: [{ count: { order: 'desc' } }],
          _source: ['ingredient', 'kind', 'count'],
        });

        out.flagged.haramItems = haram.hits.hits.map((hit) => hit._source);
      } catch (err) {
        errors.haram = err.message;
      }
    }
  } else {
    errors.flagged = flagged.reason.message;
  }

  res.json(out);
});

const port = process.env.PORT || 3001;
app.listen(port, () => console.log(`Backend running on http://localhost:${port}`));