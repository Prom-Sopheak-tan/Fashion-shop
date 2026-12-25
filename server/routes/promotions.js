const express = require('express')
const { pool } = require('../db')
const asyncHandler = require('../middleware/asyncHandler')
const { normalizePromotionCode, calculateDiscountAmount } = require('../services/promotion')

const router = express.Router()

router.get('/active', asyncHandler(async (_req, res) => {
  const [promotions] = await pool.execute(
    `SELECT id, banner_badge, banner_title, title_highlight, banner_subtitle,
            banner_image_url,
            cta_primary_text, cta_primary_link, cta_secondary_text, cta_secondary_link
     FROM promotions
     WHERE active = TRUE
       AND banner_title IS NOT NULL AND TRIM(banner_title) <> ''
       AND banner_image_url IS NOT NULL AND TRIM(banner_image_url) <> ''
       AND (starts_at IS NULL OR starts_at <= NOW())
       AND (ends_at IS NULL OR ends_at >= NOW())
     ORDER BY id DESC
    `
  )
  res.json({
    promotions: promotions.map((promotion) => ({
      ...promotion,
      id: Number(promotion.id),
    })),
  })
}))

router.get('/active-placement', asyncHandler(async (_req, res) => {
  const [[promotion]] = await pool.execute(
    `SELECT id, banner_badge, banner_title, title_highlight, banner_subtitle,
            banner_image_url, cta_primary_text, cta_primary_link,
            cta_secondary_text, cta_secondary_link, display_mode
     FROM promotions
     WHERE active = TRUE
       AND display_mode IN ('popup', 'top_bar', 'below_hero')
       AND banner_title IS NOT NULL AND TRIM(banner_title) <> ''
       AND banner_image_url IS NOT NULL AND TRIM(banner_image_url) <> ''
       AND (starts_at IS NULL OR starts_at <= NOW())
       AND (ends_at IS NULL OR ends_at >= NOW())
     ORDER BY created_at DESC, code ASC
     LIMIT 1`
  )

  res.json({
    promo: promotion ? { ...promotion, id: Number(promotion.id) } : null,
  })
}))

router.get('/', asyncHandler(async (_req, res) => {
  const [promotions] = await pool.execute(
    `SELECT code, discount, type
     FROM promotions
     WHERE active = TRUE
       AND (starts_at IS NULL OR starts_at <= NOW())
       AND (ends_at IS NULL OR ends_at >= NOW())
     ORDER BY created_at DESC, code ASC`
  )
  res.json({
    promotions: promotions.map((promotion) => ({
      ...promotion,
      discount: Number(promotion.discount),
    })),
  })
}))

router.post('/validate', asyncHandler(async (req, res) => {
  const code = normalizePromotionCode(req.body.code)
  const subtotal = Number(req.body.subtotal)
  if (!code || !Number.isFinite(subtotal) || subtotal < 0) {
    return res.status(400).json({ error: 'Enter a promo code and a valid subtotal.' })
  }

  const [[promotion]] = await pool.execute(
    `SELECT code, discount, type
     FROM promotions
     WHERE code = ? AND active = TRUE
       AND (starts_at IS NULL OR starts_at <= NOW())
       AND (ends_at IS NULL OR ends_at >= NOW())
     LIMIT 1`,
    [code]
  )
  if (!promotion) return res.status(404).json({ error: 'Invalid or inactive promo code.' })

  const normalizedPromotion = {
    ...promotion,
    discount: Number(promotion.discount),
  }
  res.json({
    promotion: {
      ...normalizedPromotion,
      discountAmount: calculateDiscountAmount(normalizedPromotion, subtotal),
    },
  })
}))

module.exports = router
