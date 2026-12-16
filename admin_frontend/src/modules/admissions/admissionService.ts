import apiClient from '../../services/apiClient'

export const admissionService = {
  getAll: (params?: any) =>
    apiClient.get('/admissions', {
      params,
    }),

  getById: (id: number) =>
    apiClient.get(`/admissions/${id}`),

  create: (payload: any) =>
  apiClient.post(
    '/admissions',
    payload
  ),

  update: (
    id: number,
    data: any
  ) =>
    apiClient.put(
      `/admissions/${id}`,
      data
    ),

  addToGroup: (id: number) =>
    apiClient.post(`/admissions/${id}/add-to-group`),

  updateStatus: (id: number, status: string) =>
    apiClient.put(`/admissions/${id}/status`, { status }),

  remove: (id: number) =>
    apiClient.delete(
      `/admissions/${id}`
    ),
}