function normalizePromotionCode(code) {
  return typeof code === 'string' ? code.trim().replace(/\s+/g, ' ').toUpperCase() : ''
}

function calculateDiscountAmount(promotion, subtotal) {
  const discount = Number(promotion.discount)
  const amount = promotion.type === 'Percentage'
    ? subtotal * discount / 100
    : discount
  return Number(Math.min(subtotal, amount).toFixed(2))
}

module.exports = { normalizePromotionCode, calculateDiscountAmount }
