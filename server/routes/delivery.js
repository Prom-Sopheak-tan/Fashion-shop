const express = require('express')
const { pool } = require('../db')
const asyncHandler = require('../middleware/asyncHandler')

const router = express.Router()

function parseJson(value) {
  return typeof value === 'string' ? JSON.parse(value) : value
}

router.get('/', asyncHandler(async (_req, res) => {
  const [[settings]] = await pool.execute(
    'SELECT payment_methods FROM delivery_settings WHERE setting_key = ? LIMIT 1',
    ['checkout']
  )
  if (!settings) {
    return res.status(503).json({ error: 'Delivery settings are not initialized.' })
  }

  const [rules] = await pool.execute(
    `SELECT id, min_qty, max_qty, standard_fee, express_fee, is_active
     FROM delivery_rules
     WHERE is_active = TRUE
     ORDER BY min_qty ASC`
  )

  res.json({
    paymentMethods: parseJson(settings.payment_methods).map((method) => ({
      ...method,
      enabled: Boolean(method.enabled),
    })),
    rules: rules.map((rule) => ({
      ...rule,
      min_qty: Number(rule.min_qty),
      max_qty: rule.max_qty == null ? null : Number(rule.max_qty),
      standard_fee: Number(rule.standard_fee),
      express_fee: Number(rule.express_fee),
      is_active: Boolean(rule.is_active),
    })),
  })
}))

module.exports = router
