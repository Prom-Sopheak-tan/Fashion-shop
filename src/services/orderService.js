import api from './api'

export async function getOrders() {
  const { data } = await api.get('/orders')
  return data.orders
}

export async function getOrder(id) {
  const { data } = await api.get(`/orders/${id}`)
  return data.order
}

export async function createOrder(order) {
  const { data } = await api.post('/orders', order)
  return data.order
}

export async function createBakongPayment(orderId) {
  const { data } = await api.post('/payments/bakong/create', { orderId })
  return data
}

export async function checkBakongPayment(orderId) {
  const { data } = await api.post('/payments/bakong/check', { orderId })
  return data
}

export async function updateOrderStatus(id, status) {
  const { data } = await api.patch(`/orders/${id}`, { status })
  return data.order
}
