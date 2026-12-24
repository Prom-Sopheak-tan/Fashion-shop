import axios from 'axios'

function getApiBaseUrl() {
  const configuredUrl = import.meta.env.VITE_API_URL
  const pageHost = window.location.hostname

  if (!configuredUrl) return `http://${pageHost}:3001/api`
  if (!configuredUrl.startsWith('http://') && !configuredUrl.startsWith('https://')) return configuredUrl

  const apiUrl = new URL(configuredUrl)
  if (
    ['localhost', '127.0.0.1'].includes(apiUrl.hostname) &&
    !['localhost', '127.0.0.1'].includes(pageHost)
  ) {
    apiUrl.hostname = pageHost
  }
  return apiUrl.toString().replace(/\/$/, '')
}

const api = axios.create({
  baseURL: getApiBaseUrl(),
  timeout: 10000,
  headers: { 'Content-Type': 'application/json' },
})

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('fashion-token')
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

api.interceptors.response.use(
  (res) => res,
  (err) => {
    if (err.response?.status === 401) {
      localStorage.removeItem('fashion-token')
      localStorage.removeItem('fashion_store')
    }
    return Promise.reject(err)
  }
)

export default api
