import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { RenewalService, type Renewal } from './RenewalService'

// both lists are loaded in one go; search, cards and paging happen in the page
const ALL = { per_page: 2000 }

export const useRenewalDueList = () =>
  useQuery<Renewal[]>({
    queryKey: ['renewal-due'],
    queryFn: () => RenewalService.renewalDue(ALL).then((r) => r.data.data ?? []),
  })

export const useRenewalHistory = () =>
  useQuery<Renewal[]>({
    queryKey: ['renewal-history'],
    queryFn: () => RenewalService.renewalHistory(ALL).then((r) => r.data.data ?? []),
  })

export const useMarkRenewalPaid = () => {
  const qc = useQueryClient()

  return useMutation({
    mutationFn: ({ id, method }: { id: number; method: string }) =>
      RenewalService.markPaid(id, method).then((r) => r.data),

    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['renewal-due'] })
      qc.invalidateQueries({ queryKey: ['renewal-history'] })
      qc.invalidateQueries({ queryKey: ['admissions'] })
      qc.invalidateQueries({ queryKey: ['admission'] })
    },
  })
}
