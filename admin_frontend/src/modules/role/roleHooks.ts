import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { roleService } from './roleService'
import { useAppDispatch } from '../../store/hooks'
import { fetchProfile } from '../auth/authSlice'

export const useRoles = (params?: Record<string, unknown>) =>
  useQuery({
    queryKey: ['roles', params],
    queryFn: () => roleService.getAll(params).then((res) => res.data),
  })

export const useRole = (id: number) =>
  useQuery({
    queryKey: ['role', id],
    queryFn: () => roleService.getById(id).then((res) => res.data.data),
    enabled: !!id,
  })

export const usePermissions = () =>
  useQuery({
    queryKey: ['permissions'],
    queryFn: () => roleService.getPermissions().then((res) => res.data.data),
  })

export const useCreateRole = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: roleService.create,
    onSuccess: () => qc.invalidateQueries({ queryKey: ['roles'] }),
  })
}

export const useUpdateRole = () => {
  const qc = useQueryClient()
  const dispatch = useAppDispatch()
  return useMutation({
    mutationFn: ({ id, payload }: any) =>
      roleService.update(id, payload),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['roles'] })
      qc.invalidateQueries({ queryKey: ['role'] })
      // the signed-in user may hold this role: reload so menus match straight away
      dispatch(fetchProfile())
    },
  })
}

export const useDeleteRole = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: roleService.remove,
    onSuccess: () => qc.invalidateQueries({ queryKey: ['roles'] }),
  })
}