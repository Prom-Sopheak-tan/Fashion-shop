const fs = require('fs')
const path = require('path')
const { Pool } = require('pg')
const bcrypt = require('bcryptjs')

if (!process.env.DATABASE_URL) {
  throw new Error('Set DATABASE_URL in server/.env before starting the API.')
}

const ssl = { rejectUnauthorized: true }
if (process.env.DATABASE_SSL_CA) {
  ssl.ca = fs.readFileSync(path.resolve(__dirname, process.env.DATABASE_SSL_CA), 'utf8')
}

const pgPool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl,
  max: 10,
})

pgPool.on('error', (error) => {
  console.error('Unexpected PostgreSQL pool error:', error.message)
})

function postgresSql(sql) {
  let index = 0
  return sql.replace(/`/g, '"').replace(/\?/g, () => `$${++index}`)
}

async function execute(client, sql, params = []) {
  try {
    const result = await client.query(postgresSql(sql), params)
    if (/^\s*(SELECT|WITH)\b/i.test(sql)) {
      return [result.rows, result.fields]
    }
    return [{
      affectedRows: result.rowCount,
      insertId: result.rows[0]?.id,
    }, result.fields]
  } catch (error) {
    if (error.code === '23505') error.code = 'ER_DUP_ENTRY'
    throw error
  }
}

const pool = {
  execute: (sql, params) => execute(pgPool, sql, params),
  query: (sql, params) => execute(pgPool, sql, params),
  async getConnection() {
    const client = await pgPool.connect()
    return {
      execute: (sql, params) => execute(client, sql, params),
      beginTransaction: () => client.query('BEGIN'),
      commit: () => client.query('COMMIT'),
      rollback: () => client.query('ROLLBACK'),
      release: () => client.release(),
    }
  },
}

const seedProducts = [
  { id: 'p-01', name: 'The Everyday Linen Shirt', category: 'Clothing', price: 58, compare_at: 72, color: 'Ivory', sizes: ['XS', 'S', 'M', 'L'], stock: 18, badge: 'Bestseller', image: 'photo-1598554747436-c9293d6a588f', description: 'A relaxed, breathable linen shirt made for slow mornings and long weekends.' },
  { id: 'p-02', name: 'Soft Structure Blazer', category: 'Clothing', price: 128, compare_at: null, color: 'Olive', sizes: ['S', 'M', 'L', 'XL'], stock: 9, badge: 'New', image: 'photo-1591047139829-d91aecb6caea', description: 'Easy tailoring in a beautifully soft, lightweight woven fabric.' },
  { id: 'p-03', name: 'Sculpted Leather Tote', category: 'Accessories', price: 96, compare_at: null, color: 'Chestnut', sizes: ['One size'], stock: 12, badge: '', image: 'photo-1548036328-c9fa89d128fa', description: 'An everyday carryall with a clean silhouette and thoughtful details.' },
  { id: 'p-04', name: 'Sunday Knit Tank', category: 'Clothing', price: 42, compare_at: null, color: 'Oat', sizes: ['XS', 'S', 'M', 'L'], stock: 24, badge: '', image: 'photo-1627225924765-552d49cf47ad', description: 'A soft cotton-knit layer that feels just right, all year round.' },
  { id: 'p-05', name: 'The Weekend Trouser', category: 'Clothing', price: 84, compare_at: null, color: 'Sand', sizes: ['XS', 'S', 'M', 'L', 'XL'], stock: 15, badge: 'New', image: 'photo-1483985988355-763728e1935b', description: 'A softly tailored high-rise trouser with a little room to move.' },
  { id: 'p-06', name: 'Quiet Hours Candle', category: 'Home', price: 34, compare_at: null, color: 'Sage', sizes: ['One size'], stock: 31, badge: '', image: 'photo-1603006905003-be475563bc59', description: 'Cedar, fig leaf, and a little quiet. Hand-poured in small batches.' },
  { id: 'p-07', name: 'Everyday Leather Belt', category: 'Accessories', price: 48, compare_at: null, color: 'Tan', sizes: ['S', 'M', 'L'], stock: 20, badge: '', image: 'photo-1548036328-c9fa89d128fa', description: 'A considered finishing touch, crafted in supple full-grain leather.' },
  { id: 'p-08', name: 'Sunday Market Basket', category: 'Accessories', price: 62, compare_at: null, color: 'Natural', sizes: ['One size'], stock: 11, badge: 'Limited', image: 'photo-1591561954557-26941169b49e', description: 'Woven by hand to carry all the lovely little things.' },
]

async function initializeDatabase() {
  const values = seedProducts.map((product) => [
    product.id,
    product.name,
    product.category,
    product.price,
    product.compare_at,
    product.compare_at != null && product.compare_at > product.price,
    product.color,
    JSON.stringify(product.sizes),
    product.stock,
    product.badge,
    product.image,
    product.description,
  ])
  const columns = '(id, name, category, price, compare_at, is_on_sale, color, sizes, stock, badge, image, description)'
  const placeholders = values.map((row, rowIndex) =>
    `(${row.map((_, columnIndex) => `$${rowIndex * row.length + columnIndex + 1}`).join(', ')})`
  ).join(', ')
  await pool.execute(
    `INSERT INTO products ${columns} VALUES ${placeholders} ON CONFLICT (id) DO NOTHING`,
    values.flat()
  )

  const [admins] = await pool.execute(
    'SELECT id FROM users WHERE email = ? LIMIT 1',
    ['admin@fashio.com']
  )
  if (!admins.length) {
    const password = await bcrypt.hash('admin123', 10)
    await pool.execute(
      'INSERT INTO users (name, email, password, role) VALUES (?, ?, ?, ?)',
      ['Fashion Admin', 'admin@fashio.com', password, 'admin']
    )
    console.log('Demo admin seeded: admin@fashio.com')
  }
}

async function checkConnection() {
  await pool.query('SELECT 1')
}

module.exports = { pool, initializeDatabase, checkConnection }
