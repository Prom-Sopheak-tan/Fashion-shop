import { defineStore } from 'pinia'
import { currentUser, login, logout, register, fetchMe, updateMe } from '../services/authService'

export const useAuthStore = defineStore('auth', {
  state: () => ({ user: currentUser(), loading: false, error: null }),
  getters: {
    isAdmin:    (state) => state.user?.role === 'admin',
    isLoggedIn: (state) => Boolean(state.user),
  },
  actions: {
    async signIn(email, password) {
      this.loading = true; this.error = null
      try { this.user = await login(email, password) }
      catch (e) { this.error = e.response?.data?.error || e.message; throw e }
      finally   { this.loading = false }
    },
    async signUp(name, email, password) {
      this.loading = true; this.error = null
      try { this.user = await register(name, email, password) }
      catch (e) { this.error = e.response?.data?.error || e.message; throw e }
      finally   { this.loading = false }
    },
    async refresh() {
      try { this.user = await fetchMe() } catch { this.signOut() }
    },
    async updateProfile(profile) {
      this.user = await updateMe(profile)
    },
    signOut() { logout(); this.user = null },
  },
})
