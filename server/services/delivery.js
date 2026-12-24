function calculateShippingFee(totalQuantity, method, rules = []) {
  if (!Number.isSafeInteger(totalQuantity) || totalQuantity < 1) return null

  const matchingRules = rules.filter((rule) =>
    Boolean(rule.is_active) &&
    Number(rule.min_qty) <= totalQuantity &&
    (rule.max_qty == null || Number(rule.max_qty) >= totalQuantity)
  )
  if (matchingRules.length !== 1) return null

  const fee = Number(method === 'express'
    ? matchingRules[0].express_fee
    : matchingRules[0].standard_fee)
  return Number.isFinite(fee) && fee >= 0 ? fee : null
}

module.exports = { calculateShippingFee }
