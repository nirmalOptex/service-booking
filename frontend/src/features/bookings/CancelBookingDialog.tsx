import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { getErrorMessage } from '@/api/client'
import { bookingsApi } from '@/api/endpoints'
import type { Booking } from '@/api/types'
import { Alert, ConfirmDialog, Input, useToast } from '@/components/ui'
import { formatDateTime } from '@/lib/format'

export function CancelBookingDialog({ booking, onClose }: { booking: Booking | null; onClose: () => void }) {
  const queryClient = useQueryClient()
  const toast = useToast()
  const [reason, setReason] = useState('')

  const mutation = useMutation({
    mutationFn: () => bookingsApi.cancel(booking!.id, reason),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['my-bookings'] })
      toast('Booking cancelled.')
      close()
    },
  })

  const close = () => {
    setReason('')
    mutation.reset()
    onClose()
  }

  return (
    <ConfirmDialog
      open={!!booking}
      title="Cancel booking?"
      message={
        booking && (
          <>
            <strong>{booking.service.name}</strong> on {formatDateTime(booking.scheduled_at)} will be cancelled. This can’t be undone.
          </>
        )
      }
      confirmLabel="Cancel booking"
      loading={mutation.isPending}
      onConfirm={() => mutation.mutate()}
      onClose={close}
    >
      <Input label="Reason (optional)" value={reason} maxLength={255} onChange={(e) => setReason(e.target.value)} />
      {mutation.isError && <Alert>{getErrorMessage(mutation.error)}</Alert>}
    </ConfirmDialog>
  )
}
