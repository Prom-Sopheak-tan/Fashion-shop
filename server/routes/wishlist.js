const express = require('express')
const { pool } = require('../db')
const { authMiddleware } = require('../middleware/auth')
const asyncHandler = require('../middleware/asyncHandler')

const router = express.Router()

async function getWishlist(userId) {
  const [rows] = await pool.execute(
    `SELECT w.id, p.id AS product_id, p.name, p.price, p.image, p.color,
       p.badge, p.sizes, p.stock
     FROM wishlist w
     JOIN products p ON p.id = w.product_id
     WHERE w.user_id = ?`,
    [userId]
  )
  return rows.map((row) => ({
    ...row,
    price: Number(row.price),
    sizes: Array.isArray(row.sizes) ? row.sizes : JSON.parse(row.sizes || '[]'),
    stock: Number(row.stock),
  }))
}

router.get('/', authMiddleware, asyncHandler(async (req, res) => {
  res.json({ items: await getWishlist(req.user.id) })
}))

router.post('/', authMiddleware, asyncHandler(async (req, res) => {
  const { product_id } = req.body
  if (!product_id) return res.status(400).json({ error: 'product_id is required.' })

  await pool.execute(
    'INSERT INTO wishlist (user_id, product_id) VALUES (?, ?) ON CONFLICT (user_id, product_id) DO NOTHING',
    [req.user.id, product_id]
  )
  res.json({ items: await getWishlist(req.user.id) })
}))

router.delete('/:product_id', authMiddleware, asyncHandler(async (req, res) => {
  await pool.execute(
    'DELETE FROM wishlist WHERE user_id = ? AND product_id = ?',
    [req.user.id, req.params.product_id]
  )
  res.json({ items: await getWishlist(req.user.id) })
}))

module.exports = router
