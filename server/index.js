const path = require('path')
require('dotenv').config({ path: path.join(__dirname, '.env') })

const express = require('express')
const cors = require('cors')
const { checkConnection, initializeDatabase } = require('./db')
const asyncHandler = require('./middleware/asyncHandler')

if (!process.env.JWT_SECRET) {
  throw new Error('Set JWT_SECRET in server/.env before starting the API.')
}

const app = express()
const defaultOrigins = ['http://localhost:5173', 'http://127.0.0.1:5173']
const viteDevPorts = new Set(['5173', '5174'])
const allowedOrigins = (process.env.CORS_ORIGINS || defaultOrigins.join(','))
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean)

app.use(cors((req, callback) => {
  const origin = req.get('Origin')
  let sameHostDevOrigin = false

  if (origin) {
    try {
      const originUrl = new URL(origin)
      sameHostDevOrigin =
        originUrl.protocol === 'http:' &&
        viteDevPorts.has(originUrl.port) &&
        originUrl.hostname === req.hostname
    } catch {
      sameHostDevOrigin = false
    }
  }

  callback(null, {
    origin: origin && (allowedOrigins.includes(origin) || sameHostDevOrigin) ? origin : false,
  })
}))
app.use(express.json({ limit: '2mb' }))
app.use('/uploads', express.static(path.join(__dirname, 'uploads'), {
  dotfiles: 'deny',
  index: false,
  maxAge: '1h',
}))

app.use('/api/auth', require('./routes/auth'))
app.use('/api/products', require('./routes/products'))
app.use('/api/orders', require('./routes/orders'))
app.use('/api/payments/bakong', require('./routes/bakong'))
app.use('/api/cart', require('./routes/cart'))
app.use('/api/wishlist', require('./routes/wishlist'))
app.use('/api/promotions', require('./routes/promotions'))
app.use('/api/delivery-pricing', require('./routes/delivery'))
app.use('/api/admin', require('./routes/admin'))

app.get('/api/health', asyncHandler(async (_req, res) => {
  await checkConnection()
  res.json({ status: 'ok', db: 'PostgreSQL', time: new Date().toISOString() })
}))

app.use((_, res) => res.status(404).json({ error: 'Route not found' }))

app.use((err, _req, res, _next) => {
  console.error('API request failed:', err.message)
  res.status(500).json({ error: 'The API could not complete this request.' })
})

async function start() {
  await initializeDatabase()
  const port = process.env.PORT || 3001
  app.listen(port, () => {
    console.log(`Fashion Store API listening on http://localhost:${port}`)
    console.log('Database: PostgreSQL')
  })
}

start().catch((error) => {
  console.error('API startup failed:', error.message)
  process.exitCode = 1
})
