import api from './api'

export async function login(email, password) {
  const { data } = await api.post('/auth/login', { email, password })
  localStorage.setItem('fashion-token', data.token)
  localStorage.setItem('fashion_store', JSON.stringify(data.user))
  return data.user
}

export async function register(name, email, password) {
  const { data } = await api.post('/auth/register', { name, email, password })
  localStorage.setItem('fashion-token', data.token)
  localStorage.setItem('fashion_store', JSON.stringify(data.user))
  return data.user
}

export async function fetchMe() {
  const { data } = await api.get('/auth/me')
  localStorage.setItem('fashion_store', JSON.stringify(data.user))
  return data.user
}

export async function updateMe(profile) {
  const { data } = await api.put('/auth/me', profile)
  localStorage.setItem('fashion_store', JSON.stringify(data.user))
  return data.user
}

export function currentUser() {
  const value = localStorage.getItem('fashion_store')
  return value ? JSON.parse(value) : null
}

export function logout() {
  localStorage.removeItem('fashion_store')
  localStorage.removeItem('fashion-token')
}
