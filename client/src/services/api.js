import axios from 'axios'

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:5000/api/v1',
  headers: { 'Content-Type': 'application/json' },
})

api.interceptors.request.use((config) => {
  const token = sessionStorage.getItem('devtrack-token')
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      sessionStorage.removeItem('devtrack-token')
      window.dispatchEvent(new Event('devtrack-session-expired'))
    }
    return Promise.reject(error)
  },
)

export const getApiError = (error) => (
  error.response?.data?.message || error.message || 'Something went wrong. Please try again.'
)
