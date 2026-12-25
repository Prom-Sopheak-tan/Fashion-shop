const express = require('express')
const { pool } = require('../db')
const { authMiddleware, adminOnly } = require('../middleware/auth')
const asyncHandler = require('../middleware/asyncHandler')
const { normalizePromotionCode } = require('../services/promotion')

const router = express.Router()
const PAYMENT_METHODS = [
  { id: 'cod', name: 'Cash on delivery' },
  { id: 'aba', name: 'ABA / KHQR' },
  { id: 'card', name: 'Credit or debit card' },
]
const PROMOTION_DISPLAY_MODES = ['hero', 'slider', 'popup', 'top_bar', 'below_hero']

function parseDeliveryRule(body) {
  const minQty = Number(body.min_qty)
  const maxQty = body.max_qty == null || body.max_qty === '' ? null : Number(body.max_qty)
  const standardFee = Number(body.standard_fee)
  const expressFee = Number(body.express_fee)
  const isActive = body.is_active === undefined ? true : body.is_active
  const validFee = (fee) =>
    Number.isFinite(fee) && fee >= 0 && fee <= 99999999.99 && Number(fee.toFixed(2)) === fee

  if (
    !Number.isSafeInteger(minQty) || minQty < 1 || minQty > 2147483647 ||
    (maxQty !== null && (!Number.isSafeInteger(maxQty) || maxQty < minQty || maxQty > 2147483647)) ||
    !validFee(standardFee) || !validFee(expressFee) ||
    typeof isActive !== 'boolean'
  ) {
    return { error: 'Enter valid quantities and non-negative fees with up to two decimals.' }
  }

  return {
    rule: {
      min_qty: minQty,
      max_qty: maxQty,
      standard_fee: standardFee,
      express_fee: expressFee,
      is_active: isActive,
    },
  }
}

function rangesOverlap(first, second) {
  const firstMax = first.max_qty == null ? Infinity : Number(first.max_qty)
  const secondMax = second.max_qty == null ? Infinity : Number(second.max_qty)
  return Number(first.min_qty) <= secondMax && Number(second.min_qty) <= firstMax
}

async function overlapsActiveRule(candidate, excludedId = null) {
  if (!candidate.is_active) return false
  const [rules] = await pool.execute(
    'SELECT id, min_qty, max_qty, is_active FROM delivery_rules WHERE is_active = TRUE'
  )
  return rules.some((rule) =>
    Number(rule.id) !== Number(excludedId) &&
    rangesOverlap(candidate, rule)
  )
}

function formatDeliveryRule(rule) {
  return {
    ...rule,
    id: Number(rule.id),
    min_qty: Number(rule.min_qty),
    max_qty: rule.max_qty == null ? null : Number(rule.max_qty),
    standard_fee: Number(rule.standard_fee),
    express_fee: Number(rule.express_fee),
    is_active: Boolean(rule.is_active),
  }
}

function parsePromotionDate(value) {
  if (value == null || value === '') return { value: null }
  if (typeof value !== 'string') return { error: 'Enter valid promotion dates.' }

  const normalized = value.replace('T', ' ')
  if (!/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}(:\d{2})?$/.test(normalized)) {
    return { error: 'Enter valid promotion dates.' }
  }
  const dateValue = normalized.length === 16 ? `${normalized}:00` : normalized
  if (!Number.isFinite(Date.parse(dateValue.replace(' ', 'T')))) {
    return { error: 'Enter valid promotion dates.' }
  }
  return { value: dateValue }
}

function parsePromotionInput(body) {
  const code = normalizePromotionCode(body.code)
  const discount = Number(body.discount === undefined ? body.discount_value : body.discount)
  const type = body.type === undefined ? body.discount_type : body.type
  const active = body.active === undefined
    ? (body.is_active === undefined ? true : body.is_active)
    : body.active
  const bannerBadge = typeof body.banner_badge === 'string' ? body.banner_badge.trim() : ''
  const bannerTitle = typeof body.banner_title === 'string' ? body.banner_title.trim() : ''
  const titleHighlight = typeof body.title_highlight === 'string' ? body.title_highlight.trim() : ''
  const bannerSubtitle = typeof body.banner_subtitle === 'string' ? body.banner_subtitle.trim() : ''
  const imageURL = typeof body.banner_image_url === 'string' ? body.banner_image_url.trim() : ''
  const primaryText = typeof body.cta_primary_text === 'string' ? body.cta_primary_text.trim() : ''
  const primaryLink = typeof body.cta_primary_link === 'string' ? body.cta_primary_link.trim() : ''
  const secondaryText = typeof body.cta_secondary_text === 'string' ? body.cta_secondary_text.trim() : ''
  const secondaryLink = typeof body.cta_secondary_link === 'string' ? body.cta_secondary_link.trim() : ''
  const displayMode = body.display_mode || 'slider'
  const startsAt = parsePromotionDate(body.starts_at)
  const endsAt = parsePromotionDate(body.ends_at)

  if (!code || code.length > 60) {
    return { error: 'Enter a promo code up to 60 characters.' }
  }
  if (!Number.isFinite(discount) || discount <= 0 ||
      (type === 'Percentage' && discount > 100) ||
      !['Percentage', 'Fixed amount'].includes(type)) {
    return { error: 'Enter a valid discount and type.' }
  }
  if (typeof active !== 'boolean') return { error: 'Choose whether the promotion is active.' }
  if (
    bannerBadge.length > 100 ||
    bannerTitle.length > 200 ||
    titleHighlight.length > 200 ||
    bannerSubtitle.length > 500 ||
    imageURL.length > 2048 ||
    primaryText.length > 80 ||
    primaryLink.length > 255 ||
    secondaryText.length > 80 ||
    secondaryLink.length > 255
  ) {
    return { error: 'Promotion banner text or image URL is too long.' }
  }
  const isValidSitePath = (value) =>
    value.startsWith('/') && !value.startsWith('//') && !value.includes('..')
  if ((primaryLink && !isValidSitePath(primaryLink)) ||
      (secondaryLink && !isValidSitePath(secondaryLink))) {
    return { error: 'Promotion buttons must link to a local site path.' }
  }
  if (imageURL) {
    const isLocalPath = imageURL.startsWith('/') && !imageURL.startsWith('//') && !imageURL.includes('..')
    let isWebURL = false
    try {
      const parsedURL = new URL(imageURL)
      isWebURL = ['http:', 'https:'].includes(parsedURL.protocol)
    } catch (_error) {
      isWebURL = false
    }
    if (!isLocalPath && !isWebURL) return { error: 'Enter an HTTP(S) image URL or a local path.' }
  }
  if (!PROMOTION_DISPLAY_MODES.includes(displayMode)) {
    return { error: 'Choose a valid promotion display mode.' }
  }
  if (startsAt.error || endsAt.error) return { error: 'Enter valid promotion dates.' }
  if (startsAt.value && endsAt.value && startsAt.value > endsAt.value) {
    return { error: 'The promotion end date must be after its start date.' }
  }

  return {
    promotion: {
      code,
      discount,
      type,
      active,
      banner_badge: bannerBadge || null,
      banner_title: bannerTitle || null,
      title_highlight: titleHighlight || null,
      banner_subtitle: bannerSubtitle || null,
      banner_image_url: imageURL || null,
      cta_primary_text: primaryText || 'Shop Now',
      cta_primary_link: primaryLink || '/shop',
      cta_secondary_text: secondaryText || null,
      cta_secondary_link: secondaryLink || '/support',
      display_mode: displayMode,
      starts_at: startsAt.value,
      ends_at: endsAt.value,
    },
  }
}

function formatPromotion(promotion) {
  const discount = Number(promotion.discount)
  const active = Boolean(promotion.active)
  return {
    ...promotion,
    id: promotion.id == null ? null : Number(promotion.id),
    discount,
    active,
    discount_value: discount,
    discount_type: promotion.type,
    is_active: active,
  }
}

router.get('/delivery', authMiddleware, adminOnly, asyncHandler(async (_req, res) => {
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
     ORDER BY min_qty ASC, id ASC`
  )
  res.json({
    paymentMethods: (typeof settings.payment_methods === 'string'
      ? JSON.parse(settings.payment_methods)
      : settings.payment_methods).map((method) => ({
      ...method,
      enabled: Boolean(method.enabled),
    })),
    rules: rules.map(formatDeliveryRule),
  })
}))

router.put('/delivery/payment-methods', authMiddleware, adminOnly, asyncHandler(async (req, res) => {
  const methods = req.body.paymentMethods
  if (!Array.isArray(methods) || methods.length !== PAYMENT_METHODS.length) {
    return res.status(400).json({ error: 'Provide all supported payment methods.' })
  }

  const normalizedMethods = []
  for (const supported of PAYMENT_METHODS) {
    const method = methods.find((entry) => entry?.id === supported.id)
    if (!method || typeof method.enabled !== 'boolean') {
      return res.status(400).json({ error: 'Each payment method must have an enabled state.' })
    }
    normalizedMethods.push({ ...supported, enabled: method.enabled })
  }
  if (!normalizedMethods.some((method) => method.enabled)) {
    return res.status(400).json({ error: 'At least one payment method must remain enabled.' })
  }

  const encodedMethods = JSON.stringify(normalizedMethods)
  await pool.execute(
    `INSERT INTO delivery_settings (setting_key, payment_methods)
     VALUES ('checkout', ?)
    ON CONFLICT (setting_key) DO UPDATE SET payment_methods = EXCLUDED.payment_methods`,
    [encodedMethods]
  )
  res.json({ paymentMethods: normalizedMethods })
}))

router.post('/delivery/rules', authMiddleware, adminOnly, asyncHandler(async (req, res) => {
  const { rule, error } = parseDeliveryRule(req.body)
  if (error) return res.status(400).json({ error })
  if (await overlapsActiveRule(rule)) {
    return res.status(409).json({ error: 'Active delivery quantity ranges cannot overlap.' })
  }

  const [result] = await pool.execute(
    `INSERT INTO delivery_rules (min_qty, max_qty, standard_fee, express_fee, is_active)
     VALUES (?, ?, ?, ?, ?) RETURNING id`,
    [rule.min_qty, rule.max_qty, rule.standard_fee, rule.express_fee, rule.is_active]
  )
  const [[savedRule]] = await pool.execute(
    `SELECT id, min_qty, max_qty, standard_fee, express_fee, is_active
     FROM delivery_rules WHERE id = ?`,
    [result.insertId]
  )
  res.status(201).json({ rule: formatDeliveryRule(savedRule) })
}))

router.put('/delivery/rules/:id', authMiddleware, adminOnly, asyncHandler(async (req, res) => {
  const id = Number(req.params.id)
  if (!Number.isSafeInteger(id) || id < 1) return res.status(404).json({ error: 'Delivery rule not found.' })

  const [[existingRule]] = await pool.execute(
    'SELECT id FROM delivery_rules WHERE id = ? LIMIT 1',
    [id]
  )
  if (!existingRule) return res.status(404).json({ error: 'Delivery rule not found.' })

  const { rule, error } = parseDeliveryRule(req.body)
  if (error) return res.status(400).json({ error })
  if (await overlapsActiveRule(rule, id)) {
    return res.status(409).json({ error: 'Active delivery quantity ranges cannot overlap.' })
  }

  await pool.execute(
    `UPDATE delivery_rules
     SET min_qty = ?, max_qty = ?, standard_fee = ?, express_fee = ?, is_active = ?
     WHERE id = ?`,
    [rule.min_qty, rule.max_qty, rule.standard_fee, rule.express_fee, rule.is_active, id]
  )
  const [[savedRule]] = await pool.execute(
    `SELECT id, min_qty, max_qty, standard_fee, express_fee, is_active
     FROM delivery_rules WHERE id = ?`,
    [id]
  )
  res.json({ rule: formatDeliveryRule(savedRule) })
}))

router.delete('/delivery/rules/:id', authMiddleware, adminOnly, asyncHandler(async (req, res) => {
  const id = Number(req.params.id)
  if (!Number.isSafeInteger(id) || id < 1) return res.status(404).json({ error: 'Delivery rule not found.' })
  const [result] = await pool.execute('DELETE FROM delivery_rules WHERE id = ?', [id])
  if (!result.affectedRows) return res.status(404).json({ error: 'Delivery rule not found.' })
  res.json({ success: true })
}))

router.get('/promotions', authMiddleware, adminOnly, asyncHandler(async (_req, res) => {
  const [promotions] = await pool.execute(
    `SELECT id, code, discount, type, active, banner_badge, banner_title, title_highlight,
            banner_subtitle, banner_image_url, cta_primary_text, cta_primary_link,
            cta_secondary_text, cta_secondary_link, display_mode,
            TO_CHAR(starts_at, 'YYYY-MM-DD"T"HH24:MI') AS starts_at,
            TO_CHAR(ends_at, 'YYYY-MM-DD"T"HH24:MI') AS ends_at,
            created_at
     FROM promotions
     ORDER BY created_at DESC, code ASC`
  )
  res.json({ promotions: promotions.map(formatPromotion) })
}))

router.post('/promotions', authMiddleware, adminOnly, asyncHandler(async (req, res) => {
  const { promotion: parsedPromotion, error } = parsePromotionInput(req.body)
  if (error) return res.status(400).json({ error })

  try {
    await pool.execute(
      `INSERT INTO promotions
       (code, discount, type, active, banner_badge, banner_title, title_highlight,
        banner_subtitle, banner_image_url, cta_primary_text, cta_primary_link,
        cta_secondary_text, cta_secondary_link, display_mode, starts_at, ends_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
         parsedPromotion.code,
         parsedPromotion.discount,
         parsedPromotion.type,
         parsedPromotion.active,
         parsedPromotion.banner_badge,
         parsedPromotion.banner_title,
         parsedPromotion.title_highlight,
         parsedPromotion.banner_subtitle,
         parsedPromotion.banner_image_url,
         parsedPromotion.cta_primary_text,
         parsedPromotion.cta_primary_link,
         parsedPromotion.cta_secondary_text,
         parsedPromotion.cta_secondary_link,
         parsedPromotion.display_mode,
         parsedPromotion.starts_at,
         parsedPromotion.ends_at,
      ]
    )
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ error: 'A promo code with this name already exists.' })
    }
    throw error
  }
  const [[promotion]] = await pool.execute(
    `SELECT id, code, discount, type, active, banner_badge, banner_title, title_highlight,
            banner_subtitle, banner_image_url, cta_primary_text, cta_primary_link,
            cta_secondary_text, cta_secondary_link, display_mode,
            TO_CHAR(starts_at, 'YYYY-MM-DD"T"HH24:MI') AS starts_at,
            TO_CHAR(ends_at, 'YYYY-MM-DD"T"HH24:MI') AS ends_at, created_at
     FROM promotions WHERE code = ?`,
    [parsedPromotion.code]
  )
  res.status(201).json({ promotion: formatPromotion(promotion) })
}))

router.put('/promotions/:code', authMiddleware, adminOnly, asyncHandler(async (req, res) => {
  const code = normalizePromotionCode(req.params.code)
  const { promotion, error } = parsePromotionInput({ ...req.body, code })
  if (error) return res.status(400).json({ error })

  const [result] = await pool.execute(
    `UPDATE promotions
     SET discount = ?, type = ?, active = ?, banner_badge = ?, banner_title = ?,
         title_highlight = ?, banner_subtitle = ?, banner_image_url = ?,
         cta_primary_text = ?, cta_primary_link = ?, cta_secondary_text = ?,
         cta_secondary_link = ?, display_mode = ?, starts_at = ?, ends_at = ?
     WHERE code = ?`,
    [
      promotion.discount,
      promotion.type,
      promotion.active,
      promotion.banner_badge,
      promotion.banner_title,
      promotion.title_highlight,
      promotion.banner_subtitle,
      promotion.banner_image_url,
      promotion.cta_primary_text,
      promotion.cta_primary_link,
      promotion.cta_secondary_text,
      promotion.cta_secondary_link,
      promotion.display_mode,
      promotion.starts_at,
      promotion.ends_at,
      code,
    ]
  )
  if (!result.affectedRows) {
    const [[existing]] = await pool.execute('SELECT code FROM promotions WHERE code = ?', [code])
    if (!existing) return res.status(404).json({ error: 'Promo code not found.' })
  }
  const [[savedPromotion]] = await pool.execute(
    `SELECT id, code, discount, type, active, banner_badge, banner_title, title_highlight,
            banner_subtitle, banner_image_url, cta_primary_text, cta_primary_link,
            cta_secondary_text, cta_secondary_link, display_mode,
            TO_CHAR(starts_at, 'YYYY-MM-DD"T"HH24:MI') AS starts_at,
            TO_CHAR(ends_at, 'YYYY-MM-DD"T"HH24:MI') AS ends_at, created_at
     FROM promotions WHERE code = ?`,
    [code]
  )
  res.json({ promotion: formatPromotion(savedPromotion) })
}))

router.patch('/promotions/:code', authMiddleware, adminOnly, asyncHandler(async (req, res) => {
  if (typeof req.body.active !== 'boolean') {
    return res.status(400).json({ error: 'Choose whether the promotion is active.' })
  }
  const code = normalizePromotionCode(req.params.code)
  const [result] = await pool.execute(
    'UPDATE promotions SET active = ? WHERE code = ?',
    [req.body.active, code]
  )
  if (!result.affectedRows) {
    const [[existing]] = await pool.execute('SELECT code FROM promotions WHERE code = ?', [code])
    if (!existing) return res.status(404).json({ error: 'Promo code not found.' })
  }
  res.json({ success: true, active: req.body.active })
}))

router.delete('/promotions/:code', authMiddleware, adminOnly, asyncHandler(async (req, res) => {
  const code = normalizePromotionCode(req.params.code)
  const [result] = await pool.execute('DELETE FROM promotions WHERE code = ?', [code])
  if (!result.affectedRows) return res.status(404).json({ error: 'Promo code not found.' })
  res.json({ success: true })
}))

router.get('/stats', authMiddleware, adminOnly, asyncHandler(async (req, res) => {
  const [rows] = await pool.query(
    `SELECT
      (SELECT COALESCE(SUM(total), 0) FROM orders) AS revenue,
      (SELECT COUNT(*) FROM orders) AS orders,
      (SELECT COUNT(*) FROM products) AS products,
      (SELECT COUNT(*) FROM users WHERE role = 'customer') AS customers`
  )
  const [totals] = rows
  res.json({
    revenue: Number(totals.revenue),
    orders: Number(totals.orders),
    products: Number(totals.products),
    customers: Number(totals.customers),
  })
}))

router.get('/customers', authMiddleware, adminOnly, asyncHandler(async (req, res) => {
  const [customers] = await pool.execute(
    `SELECT id, name, email, phone, address, created_at
     FROM users WHERE role = 'customer'
     ORDER BY created_at DESC, id ASC`
  )
  res.json({ customers })
}))

module.exports = router
