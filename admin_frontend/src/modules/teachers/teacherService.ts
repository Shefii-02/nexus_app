import apiClient from '../../services/apiClient'

/** ========================
 * RESPONSE TYPES
 ======================== */

export interface TeacherCourse {
  id: number
  name: string
  code?: string
  class_type?: string
  status?: string
  started_at?: string
  ended_at?: string
  role: 'primary' | 'addon'
}

export interface TeacherClass {
  id: number
  title: string
  course?: string
  class_number?: number
  scheduled_date?: string
  duration_minutes?: number
  status?: string
}

export interface Teacher {
  id: number
  subject: string
  qualification: string
  experience_years: number
  address?: string
  status?: string
  courses_count?: number
  created_at?: string
  last_active?: string
  courses?: TeacherCourse[]
  classes?: TeacherClass[]


  user: {
    id: number
    name: string
    email: string
    phone?: string
    status?: string
    last_activated?: string
    last_active?: string
    created_at?: string
  }

}

export interface TeacherListResponse {
  data: Teacher[]
  pagination?: {
    last_page?: number
    total?: number
    current_page?: number
    per_page?: number
  }
}

/** ========================
 * REQUEST PAYLOADS
 ======================== */


export interface TeacherFormPayload {
  subject: string
  qualification: string
  experience_years: number
  address?: string
  status?: string
  name: string
  email: string
  phone?: string
  password: string
}


export const teacherService = {
  getAll: (params?: Record<string, string | number | boolean>) =>
    apiClient.get<TeacherListResponse>('/teachers', { params }),
  getById: (id: number) => apiClient.get<{ data: Teacher }>(`/teachers/${id}`),
  create: (payload: TeacherFormPayload) => apiClient.post<Teacher>('/teachers', payload),
  update: (id: number, payload: TeacherFormPayload) => apiClient.put<Teacher>(`/teachers/${id}`, payload),
  remove: (id: number) => apiClient.delete<void>(`/teachers/${id}`),
}
