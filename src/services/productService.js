import api from './api'

export async function getProducts(params = {}) {
  const { data } = await api.get('/products', { params })
  return data.products
}

export async function getProduct(id) {
  const { data } = await api.get(`/products/${id}`)
  return data.product
}

export async function getCategories() {
  const products = await getProducts()
  return [...new Set(products.map((p) => p.category))]
}

export async function createProduct(product) {
  const { data } = await api.post('/products', product)
  return data.product
}

export async function updateProduct(id, product) {
  const { data } = await api.put(`/products/${id}`, product)
  return data.product
}

export async function deleteProduct(id) {
  await api.delete(`/products/${id}`)
}
