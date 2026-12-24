import api from './api'

export async function getDashboardStats() {
  const { data } = await api.get('/admin/stats')
  return data
}

export async function getCustomers() {
  const { data } = await api.get('/admin/customers')
  return data.customers
}
