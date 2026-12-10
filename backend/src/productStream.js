const demoProducts = [
  { product_name: 'Hummus', barcode: '6111111000028', status: 'halal', ingredients: ['chickpeas', 'tahini', 'olive oil', 'salt'] },
  { product_name: 'Pork Sausage', barcode: '6111111000027', status: 'haram', ingredients: ['pork', 'salt', 'spices'] },
  { product_name: 'Mystery Snack', barcode: '6111111000024', status: 'unknown', reasons: ['No ingredient list available'] },
  { product_name: 'Gummy Bears', barcode: '6111111000012', status: 'mushbooh', ingredients: ['sugar', 'gelatin'] },
  { product_name: 'Herbal Tea', barcode: '6111111000031', status: 'halal', ingredients: ['mint', 'chamomile'] },
  { product_name: 'Strawberry Candy', barcode: '6111111000032', status: 'mushbooh', ingredients: ['sugar', 'E471'] },
];

function streamDemoProducts(req, res) {
  res.set({
    'Content-Type': 'text/event-stream; charset=utf-8',
    'Cache-Control': 'no-cache, no-transform',
    'X-Accel-Buffering': 'no',
  });
  res.flushHeaders();
  res.write('retry: 3000\n\n');

  let next = 0;
  function sendProduct() {
    const product = demoProducts[next];
    next = (next + 1) % demoProducts.length;
    const data = { mode: 'demo', emitted_at: new Date().toISOString(), product };
    res.write('event: classification\ndata: ' + JSON.stringify(data) + '\n\n');
  }

  sendProduct();
  const timer = setInterval(sendProduct, 4000);
  res.once('close', () => clearInterval(timer));
}

module.exports = { streamDemoProducts };
