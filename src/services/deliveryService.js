import api from './api'

export function getTotalQuantity(items = []) {
  return items.reduce((total, item) => {
    const quantity = Number(item?.quantity ?? item?.qty ?? 0)
    return total + (Number.isSafeInteger(quantity) && quantity > 0 ? quantity : 0)
  }, 0)
}

export function calculateShippingFee(totalQuantity, method, rules = []) {
  if (!Number.isSafeInteger(totalQuantity) || totalQuantity < 1) return null

  const matchingRules = rules.filter((rule) =>
    rule.is_active !== false &&
    Number(rule.min_qty) <= totalQuantity &&
    (rule.max_qty == null || Number(rule.max_qty) >= totalQuantity)
  )
  if (matchingRules.length !== 1) return null

  const fee = Number(method === 'express'
    ? matchingRules[0].express_fee
    : matchingRules[0].standard_fee)
  return Number.isFinite(fee) && fee >= 0 ? fee : null
}

export async function getDeliveryPricing() {
  const { data } = await api.get('/delivery-pricing')
  return data
}

export async function getAdminDeliverySettings() {
  const { data } = await api.get('/admin/delivery')
  return data
}

export async function savePaymentMethods(paymentMethods) {
  const { data } = await api.put('/admin/delivery/payment-methods', { paymentMethods })
  return data.paymentMethods
}

export async function createDeliveryRule(rule) {
  const { data } = await api.post('/admin/delivery/rules', rule)
  return data.rule
}

export async function updateDeliveryRule(id, rule) {
  const { data } = await api.put(`/admin/delivery/rules/${id}`, rule)
  return data.rule
}

export async function deleteDeliveryRule(id) {
  await api.delete(`/admin/delivery/rules/${id}`)
}
