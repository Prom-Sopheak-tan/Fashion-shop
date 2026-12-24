const express = require('express')
const { pool } = require('../db')
const { authMiddleware, adminOnly } = require('../middleware/auth')
const asyncHandler = require('../middleware/asyncHandler')

const router = express.Router()

function parse(product) {
  const compareAt = product.compare_at == null ? null : Number(product.compare_at)
  return {
    ...product,
    sizes: Array.isArray(product.sizes) ? product.sizes : JSON.parse(product.sizes || '[]'),
    price: Number(product.price),
    compare_at: compareAt,
    compare_at_price: compareAt,
    is_on_sale: Boolean(product.is_on_sale),
    stock: Number(product.stock),
  }
}

function parsePriceFields(body) {
  const price = Number(body.price)
  const compareAtInput = body.compare_at_price === undefined ? body.compare_at : body.compare_at_price
  const compareAt = compareAtInput == null || compareAtInput === '' ? null : Number(compareAtInput)
  const isOnSale = body.is_on_sale === undefined
    ? compareAt != null && compareAt > price
    : body.is_on_sale
  const validMoney = (value) =>
    Number.isFinite(value) && value >= 0.01 && value <= 99999999.99 &&
    Number(value.toFixed(2)) === value

  if (!validMoney(price)) {
    return { error: 'Enter a valid selling price with up to two decimals.' }
  }
  if (compareAt !== null && !validMoney(compareAt)) {
    return { error: 'Enter a valid original price or leave it blank.' }
  }
  if (typeof isOnSale !== 'boolean') {
    return { error: 'Choose whether the product is on sale.' }
  }
  if (isOnSale && (compareAt === null || compareAt <= price)) {
    return { error: 'An active sale needs an original price higher than the selling price.' }
  }
  return { price, compareAt, isOnSale }
}

router.get('/', asyncHandler(async (req, res) => {
  const conditions = []
  const params = []
  if (typeof req.query.category === 'string' && req.query.category) {
    conditions.push('category = ?')
    params.push(req.query.category)
  }
  if (typeof req.query.search === 'string' && req.query.search.trim()) {
    const search = req.query.search.trim().replace(/[\\%_]/g, '\\$&')
    conditions.push('(LOWER(name) LIKE ? OR LOWER(COALESCE(description, \'\')) LIKE ?)')
    params.push(`%${search.toLowerCase()}%`, `%${search.toLowerCase()}%`)
  }
  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : ''
  const [products] = await pool.execute(
    `SELECT * FROM products ${where} ORDER BY created_at DESC, id ASC`,
    params
  )
  res.json({ products: products.map(parse) })
}))

router.get('/:id', asyncHandler(async (req, res) => {
  const [[product]] = await pool.execute('SELECT * FROM products WHERE id = ? LIMIT 1', [req.params.id])
  if (!product) return res.status(404).json({ error: 'Product not found.' })
  res.json({ product: parse(product) })
}))

router.post('/', authMiddleware, adminOnly, asyncHandler(async (req, res) => {
  const { id, name, category, color, sizes, stock, badge, image, description } = req.body
  const { price, compareAt, isOnSale, error } = parsePriceFields(req.body)
  if (error) return res.status(400).json({ error })
  if (!id || !name || !category) {
    return res.status(400).json({ error: 'id, name, category and price are required.' })
  }

  try {
    await pool.execute(
      `INSERT INTO products
        (id, name, category, price, compare_at, is_on_sale, color, sizes, stock, badge, image, description)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [id, name, category, price, compareAt, isOnSale ? 1 : 0, color || '',
        JSON.stringify(Array.isArray(sizes) ? sizes : []), stock ?? 0, badge || '',
        image || '', description || '']
    )
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') return res.status(409).json({ error: 'Product ID already exists.' })
    throw error
  }
  const [[product]] = await pool.execute('SELECT * FROM products WHERE id = ?', [id])
  res.status(201).json({ product: parse(product) })
}))

router.put('/:id', authMiddleware, adminOnly, asyncHandler(async (req, res) => {
  const { name, category, color, sizes, stock, badge, image, description } = req.body
  const { price, compareAt, isOnSale, error } = parsePriceFields(req.body)
  if (error) return res.status(400).json({ error })
  if (!name || !category) {
    return res.status(400).json({ error: 'Product name and category are required.' })
  }
  const [result] = await pool.execute(
    `UPDATE products SET name = ?, category = ?, price = ?, compare_at = ?, is_on_sale = ?, color = ?,
      sizes = ?, stock = ?, badge = ?, image = ?, description = ? WHERE id = ?`,
    [name, category, price, compareAt, isOnSale ? 1 : 0, color || '',
      JSON.stringify(Array.isArray(sizes) ? sizes : []), stock, badge || '',
      image || '', description || '', req.params.id]
  )
  if (!result.affectedRows) {
    const [[existingProduct]] = await pool.execute(
      'SELECT id FROM products WHERE id = ? LIMIT 1',
      [req.params.id]
    )
    if (!existingProduct) return res.status(404).json({ error: 'Product not found.' })
  }
  const [[product]] = await pool.execute('SELECT * FROM products WHERE id = ?', [req.params.id])
  res.json({ product: parse(product) })
}))

router.delete('/:id', authMiddleware, adminOnly, asyncHandler(async (req, res) => {
  const [result] = await pool.execute('DELETE FROM products WHERE id = ?', [req.params.id])
  if (!result.affectedRows) return res.status(404).json({ error: 'Product not found.' })
  res.json({ success: true })
}))

module.exports = router
