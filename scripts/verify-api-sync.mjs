  { id: 'okx', label: 'OKX', routes: [
    { name: 'quote', path: '/api/financial/okx/market/ticker?instId=BTC-USDT', expect: { path: 'data.0.last', gt: 0 } },
    { name: 'candles', path: '/api/financial/okx/market/candles?instId=BTC-USDT&bar=1H&limit=10', expect: { path: 'data', minItems: 1 } },
  ] },
