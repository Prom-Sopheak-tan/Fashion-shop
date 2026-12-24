import api from './api'

export function resolvePromotionImageUrl(imagePath) {
  if (typeof imagePath !== 'string') return ''
  if (!imagePath.startsWith('/uploads/')) return imagePath
  const apiUrl = new URL(api.defaults.baseURL, window.location.origin)
  return new URL(imagePath, apiUrl.origin).toString()
}

export async function getPromotions() {
  const { data } = await api.get('/admin/promotions')
  return data.promotions
}

export async function createPromotion(promotion) {
  const { data } = await api.post('/admin/promotions', promotion)
  return data.promotion
}

export async function updatePromotion(code, promotion) {
  const { data } = await api.put(`/admin/promotions/${encodeURIComponent(code)}`, promotion)
  return data.promotion
}

export async function deletePromotion(code) {
  await api.delete(`/admin/promotions/${encodeURIComponent(code)}`)
}

export async function getActivePromotion() {
  const { data } = await api.get('/promotions/active-placement')
  return data.promo || null
}

export async function getActivePromotions() {
  const { data } = await api.get('/promotions/active')
  if (Array.isArray(data)) return data
  if (Array.isArray(data?.promotions)) return data.promotions
  return data?.promo ? [data.promo] : []
}

export async function getAvailablePromotions() {
  const { data } = await api.get('/promotions')
  return data.promotions
}

export async function validatePromotion(code, subtotal) {
  const { data } = await api.post('/promotions/validate', { code, subtotal })
  return data.promotion
}
