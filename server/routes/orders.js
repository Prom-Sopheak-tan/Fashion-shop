const express = require('express')
const { pool } = require('../db')
const { authMiddleware, adminOnly } = require('../middleware/auth')
const asyncHandler = require('../middleware/asyncHandler')
const { normalizePromotionCode, calculateDiscountAmount } = require('../services/promotion')
const { calculateShippingFee } = require('../services/delivery')

const router = express.Router()
const ORDER_STATUSES = ['Processing', 'Shipped', 'Delivered', 'Cancelled']

function parse(order) {
  return {
    ...order,
    items: typeof order.items === 'string' ? JSON.parse(order.items) : (order.items || []),
    customer: typeof order.customer === 'string' ? JSON.parse(order.customer) : (order.customer || {}),
    shipping: typeof order.shipping === 'string' ? JSON.parse(order.shipping) : (order.shipping || {}),
    total: Number(order.total),
    subtotal: Number(order.subtotal || 0),
    discount: Number(order.discount || 0),
    delivery_fee: Number(order.delivery_fee || 0),
  }
}

router.get('/', authMiddleware, asyncHandler(async (req, res) => {
  const isAdmin = req.user.role === 'admin'
  const [orders] = await pool.execute(
    `SELECT * FROM orders ${isAdmin ? '' : 'WHERE user_id = ?'}
     ORDER BY created_at DESC, id ASC`,
    isAdmin ? [] : [req.user.id]
  )
  res.json({ orders: orders.map(parse) })
}))

router.get('/:id', authMiddleware, asyncHandler(async (req, res) => {
  const [[order]] = await pool.execute('SELECT * FROM orders WHERE id = ? LIMIT 1', [req.params.id])
  if (!order) return res.status(404).json({ error: 'Order not found.' })
  if (req.user.role !== 'admin' && Number(order.user_id) !== Number(req.user.id)) {
    return res.status(403).json({ error: 'Forbidden.' })
  }
  res.json({ order: parse(order) })
}))

router.post('/', authMiddleware, asyncHandler(async (req, res) => {
  const { customer, shipping } = req.body
  const paymentMethodId = req.body.paymentMethodId
  const promoCode = normalizePromotionCode(req.body.promoCode)
  const shippingDetails = shipping && typeof shipping === 'object' && !Array.isArray(shipping)
    ? shipping
    : {}
  const shippingMethod = shippingDetails.method || 'standard'
  if (!['standard', 'express'].includes(shippingMethod)) {
    return res.status(400).json({ error: 'Invalid delivery method.' })
  }

  const [[deliverySettings]] = await pool.execute(
    'SELECT payment_methods FROM delivery_settings WHERE setting_key = ? LIMIT 1',
    ['checkout']
  )
  if (!deliverySettings) {
    return res.status(503).json({ error: 'Delivery settings are not initialized.' })
  }
  const configuredPaymentMethods = typeof deliverySettings.payment_methods === 'string'
    ? JSON.parse(deliverySettings.payment_methods)
    : deliverySettings.payment_methods
  const selectedPaymentMethod = configuredPaymentMethods.find((method) =>
    method.id === paymentMethodId && method.enabled
  )
  if (!selectedPaymentMethod) {
    return res.status(400).json({ error: 'Selected payment method is unavailable.' })
  }

  const [cartRows] = await pool.execute(
    `SELECT ci.product_id, ci.size, ci.quantity, p.name, p.price, p.image
     FROM cart_items ci
     JOIN products p ON p.id = ci.product_id
     WHERE ci.user_id = ?`,
    [req.user.id]
  )
  if (!cartRows.length) return res.status(400).json({ error: 'Your cart is empty.' })
  if (cartRows.some((item) =>
    typeof item.product_id !== 'string' ||
    typeof item.size !== 'string' ||
    !Number.isSafeInteger(Number(item.quantity)) ||
    Number(item.quantity) < 1
  )) {
    return res.status(400).json({ error: 'The cart contains an invalid item.' })
  }

  const orderItems = cartRows.map((item) => ({
    product_id: item.product_id,
    name: item.name,
    price: Number(item.price),
    image: item.image,
    size: item.size,
    quantity: Number(item.quantity),
  }))
  const subtotal = Number(orderItems.reduce(
    (sum, item) => sum + item.price * item.quantity,
    0
  ).toFixed(2))
  const totalQuantity = orderItems.reduce((sum, item) => sum + item.quantity, 0)
  let discount = 0
  if (promoCode) {
    const [[promotion]] = await pool.execute(
      'SELECT code, discount, type FROM promotions WHERE code = ? AND active = TRUE LIMIT 1',
      [promoCode]
    )
    if (!promotion) return res.status(400).json({ error: 'Invalid or inactive promo code.' })
    discount = calculateDiscountAmount(promotion, subtotal)
  }
  const [deliveryRules] = await pool.execute(
    `SELECT min_qty, max_qty, standard_fee, express_fee, is_active
     FROM delivery_rules
     WHERE is_active = TRUE`
  )
  const deliveryFee = calculateShippingFee(totalQuantity, shippingMethod, deliveryRules)
  if (deliveryFee === null) {
    return res.status(409).json({ error: 'No active delivery rule matches the cart quantity.' })
  }
  const orderTotal = Number((subtotal - discount + deliveryFee).toFixed(2))

  const id = `MS-${Date.now().toString().slice(-7)}`
  const connection = await pool.getConnection()
  try {
    await connection.beginTransaction()
    await connection.execute(
      `INSERT INTO orders
        (id, user_id, customer, items, total, subtotal, discount, promo_code, delivery_fee, status, shipping, payment, payment_method_id)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [id, req.user.id, JSON.stringify(customer || {}), JSON.stringify(orderItems),
        orderTotal, subtotal, discount, promoCode || null, deliveryFee,
        'Processing', JSON.stringify({ ...shippingDetails, method: shippingMethod }),
        selectedPaymentMethod.name, selectedPaymentMethod.id]
    )
    await connection.execute('DELETE FROM cart_items WHERE user_id = ?', [req.user.id])
    await connection.commit()
  } catch (error) {
    await connection.rollback()
    throw error
  } finally {
    connection.release()
  }
  const [[order]] = await pool.execute('SELECT * FROM orders WHERE id = ?', [id])
  res.status(201).json({ order: parse(order) })
}))

router.patch('/:id', authMiddleware, adminOnly, asyncHandler(async (req, res) => {
  const { status } = req.body
  if (!ORDER_STATUSES.includes(status)) return res.status(400).json({ error: 'Invalid order status.' })

  const [result] = await pool.execute(
    'UPDATE orders SET status = ? WHERE id = ?',
    [status, req.params.id]
  )
  if (!result.affectedRows) return res.status(404).json({ error: 'Order not found.' })
  const [[order]] = await pool.execute('SELECT * FROM orders WHERE id = ?', [req.params.id])
  res.json({ order: parse(order) })
}))

module.exports = router
