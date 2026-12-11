import { api } from './api'

export const getTasks = async (filters = {}) => (
  await api.get('/tasks', { params: filters })
).data
export const getTask = async (id) => (await api.get(`/tasks/${id}`)).data
export const createTask = async (payload) => (await api.post('/tasks', payload)).data
export const updateTask = async (id, payload) => (await api.put(`/tasks/${id}`, payload)).data
export const deleteTask = async (id) => (await api.delete(`/tasks/${id}`)).data
