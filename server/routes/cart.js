const express = require('express')
const { pool } = require('../db')
const { authMiddleware } = require('../middleware/auth')
const asyncHandler = require('../middleware/asyncHandler')

const router = express.Router()

async function getCart(userId) {
  const [rows] = await pool.execute(
    `SELECT ci.id, ci.product_id, ci.size, ci.quantity,
       p.name, p.price, p.image, p.color
     FROM cart_items ci
     JOIN products p ON p.id = ci.product_id
     WHERE ci.user_id = ?`,
    [userId]
  )
  return rows.map((item) => ({
    ...item,
    price: Number(item.price),
  }))
}

router.get('/', authMiddleware, asyncHandler(async (req, res) => {
  res.json({ items: await getCart(req.user.id) })
}))

router.post('/', authMiddleware, asyncHandler(async (req, res) => {
  const { product_id, size, quantity = 1 } = req.body
  if (!product_id || !size) return res.status(400).json({ error: 'product_id and size are required.' })
  if (!Number.isInteger(quantity) || quantity < 1) return res.status(400).json({ error: 'quantity must be a positive integer.' })

  await pool.execute(
    `INSERT INTO cart_items (user_id, product_id, size, quantity)
     VALUES (?, ?, ?, ?)
    ON CONFLICT (user_id, product_id, size)
    DO UPDATE SET quantity = cart_items.quantity + EXCLUDED.quantity`,
    [req.user.id, product_id, size, quantity]
  )
  res.json({ items: await getCart(req.user.id) })
}))

router.put('/:id', authMiddleware, asyncHandler(async (req, res) => {
  const { quantity } = req.body
  if (!Number.isInteger(quantity) || quantity < 1) {
    return res.status(400).json({ error: 'quantity must be a positive integer.' })
  }
  await pool.execute(
    'UPDATE cart_items SET quantity = ? WHERE id = ? AND user_id = ?',
    [quantity, req.params.id, req.user.id]
  )
  res.json({ items: await getCart(req.user.id) })
}))

router.delete('/:id', authMiddleware, asyncHandler(async (req, res) => {
  await pool.execute('DELETE FROM cart_items WHERE id = ? AND user_id = ?', [req.params.id, req.user.id])
  res.json({ items: await getCart(req.user.id) })
}))

router.delete('/', authMiddleware, asyncHandler(async (req, res) => {
  await pool.execute('DELETE FROM cart_items WHERE user_id = ?', [req.user.id])
  res.json({ items: [] })
}))

module.exports = router
