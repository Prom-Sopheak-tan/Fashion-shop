const mysql = require('mysql2/promise')
const bcrypt = require('bcryptjs')

const pool = mysql.createPool({
  host: process.env.DB_HOST || 'localhost',
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASS || '',
  database: process.env.DB_NAME || 'better-sopheak',
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
})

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
    product.compare_at != null && product.compare_at > product.price ? 1 : 0,
    product.color,
    JSON.stringify(product.sizes),
    product.stock,
    product.badge,
    product.image,
    product.description,
  ])
  await pool.query(
    `INSERT IGNORE INTO products
      (id, name, category, price, compare_at, is_on_sale, color, sizes, stock, badge, image, description)
     VALUES ?`,
    [values]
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
