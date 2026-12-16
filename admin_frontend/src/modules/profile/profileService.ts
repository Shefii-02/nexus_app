import apiClient from '../../services/apiClient'

export const profileService = {
  update: (form: FormData) =>
    apiClient.post('/me/profile', form, { headers: { 'Content-Type': 'multipart/form-data' } }),

  changePassword: (payload: { current_password: string; password: string; password_confirmation: string }) =>
    apiClient.post('/me/password', payload),
}
