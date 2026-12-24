import { defineStore } from 'pinia'
import api from '../services/api'
import { useAuthStore } from './auth'

const LOCAL_KEY = 'maison-cart'

function normalizeItems(items) {
  return items.map((item) => ({
    ...item,
    price: Number(item.price),
    quantity: Number(item.quantity),
  }))
}

export const useCartStore = defineStore('cart', {
  state: () => ({ items: [], loading: false }),
  getters: {
    count:    (state) => state.items.reduce((sum, i) => sum + Number(i.quantity), 0),
    subtotal: (state) => state.items.reduce((sum, i) => sum + Number(i.price) * Number(i.quantity), 0),
  },
  actions: {
    // Load cart — from API if logged in, else localStorage
    async load() {
      const auth = useAuthStore()
      if (auth.isLoggedIn) {
        try {
          const { data } = await api.get('/cart')
          this.items = normalizeItems(data.items)
        } catch { this.items = [] }
      } else {
        this.items = normalizeItems(JSON.parse(localStorage.getItem(LOCAL_KEY) || '[]'))
      }
    },

    persist() {
      localStorage.setItem(LOCAL_KEY, JSON.stringify(this.items))
    },

    async add(product, size = product.sizes?.[0], quantity = 1) {
      const auth = useAuthStore()
      if (auth.isLoggedIn) {
        const { data } = await api.post('/cart', { product_id: product.id, size, quantity })
        this.items = normalizeItems(data.items)
      } else {
        const existing = this.items.find((i) => i.product_id === product.id && i.size === size)
        if (existing) existing.quantity += quantity
        else this.items.push({ product_id: product.id, name: product.name, price: product.price, image: product.image, color: product.color, size, quantity })
        this.persist()
      }
    },

    async setQuantity(cartId, quantity) {
      const auth = useAuthStore()
      if (auth.isLoggedIn) {
        const { data } = await api.put(`/cart/${cartId}`, { quantity })
        this.items = normalizeItems(data.items)
      } else {
        const item = this.items.find((i) => i.id === cartId)
        if (item) item.quantity = Math.max(1, quantity)
        this.persist()
      }
    },

    async remove(cartId) {
      const auth = useAuthStore()
      if (auth.isLoggedIn) {
        const { data } = await api.delete(`/cart/${cartId}`)
        this.items = normalizeItems(data.items)
      } else {
        this.items = this.items.filter((i) => i.id !== cartId)
        this.persist()
      }
    },

    async clear() {
      const auth = useAuthStore()
      if (auth.isLoggedIn) {
        await api.delete('/cart')
      }
      this.items = []
      localStorage.removeItem(LOCAL_KEY)
    },
  },
})
