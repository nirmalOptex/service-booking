import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { Controller, useForm } from 'react-hook-form'
import { Link, useNavigate, useParams } from 'react-router'
import { z } from 'zod'
import { bookingsApi, servicesApi } from '@/api/endpoints'
import { Alert, Button, Card, DatePicker, ErrorState, Input, PageHeader, PageLoader, Select, Textarea, useToast } from '@/components/ui'
import { applyServerErrors } from '@/lib/forms'
import { formatDuration, formatPrice, toLocalInputValue } from '@/lib/format'

const MAX_DAYS_AHEAD = 90
// Half-hour slots across the whole day; the backend has no opening-hours rule.
const TIMES = Array.from({ length: 48 }, (_, i) => `${String(i >> 1).padStart(2, '0')}:${i % 2 ? '30' : '00'}`)

const schema = z.object({
  scheduled_at: z
    .string()
    .min(1, 'Choose a date and time.')
    .regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/, 'Choose a time as well.')
    .refine((v) => new Date(v) > new Date(), 'Choose a time in the future.')
    .refine(
      (v) => new Date(v).getTime() <= Date.now() + MAX_DAYS_AHEAD * 86_400_000,
      `Bookings can be made at most ${MAX_DAYS_AHEAD} days ahead.`,
    ),
  contact_phone: z
    .string()
    .trim()
    .regex(/^\+?[0-9\s\-()]{6,30}$/, 'Enter a valid phone number.'),
  address: z.string().trim().min(5, 'Enter the full service address.').max(255),
  notes: z.string().max(2000).optional(),
})
type FormValues = z.infer<typeof schema>

export function BookServicePage() {
  const id = Number(useParams().id)
  const navigate = useNavigate()
  const toast = useToast()
  const queryClient = useQueryClient()
  const [formError, setFormError] = useState<string | null>(null)
  const [{ minDate, maxDate }] = useState(() => ({
    minDate: toLocalInputValue(new Date(Date.now() + 60 * 60_000)),
    maxDate: toLocalInputValue(new Date(Date.now() + MAX_DAYS_AHEAD * 86_400_000)),
  }))
  const service = useQuery({ queryKey: ['service', id], queryFn: () => servicesApi.get(id) })

  const { register, control, handleSubmit, setError, formState } = useForm<FormValues>({ resolver: zodResolver(schema), defaultValues: { scheduled_at: '' } })
  const { errors } = formState

  const mutation = useMutation({
    mutationFn: (values: FormValues) =>
      bookingsApi.create({
        service_id: id,
        // The picker yields local wall time; send an absolute ISO timestamp.
        scheduled_at: new Date(values.scheduled_at).toISOString(),
        contact_phone: values.contact_phone,
        address: values.address,
        notes: values.notes || undefined,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['my-bookings'] })
      toast('Booking requested! We’ll confirm it shortly.')
      navigate('/bookings')
    },
    onError: (err) => setFormError(applyServerErrors(err, setError, ['scheduled_at', 'contact_phone', 'address', 'notes'])),
  })

  if (service.isPending) return <PageLoader />
  if (service.isError) return <ErrorState error={service.error} onRetry={() => service.refetch()} />


  return (
    <div className="mx-auto max-w-3xl">
      <Link to={`/services/${id}`} className="text-sm text-stone-500 hover:text-stone-700">
        ← Back to service
      </Link>
      <PageHeader title="Book a service" />
      <div className="grid gap-6 md:grid-cols-3">
        <Card className="h-fit p-5 md:order-2">
          <p className="text-xs uppercase tracking-wide text-stone-500">{service.data.category}</p>
          <p className="mt-1 font-semibold text-ink">{service.data.name}</p>
          <p className="mt-3 text-2xl font-semibold">{formatPrice(service.data.price)}</p>
          <p className="text-sm text-stone-500">{formatDuration(service.data.duration_minutes)}</p>
        </Card>

        <Card className="p-6 md:col-span-2">
          <form
            onSubmit={handleSubmit((v) => {
              setFormError(null)
              mutation.mutate(v)
            })}
            className="space-y-4"
            noValidate
          >
            {formError && <Alert>{formError}</Alert>}
            <Controller
              name="scheduled_at"
              control={control}
              render={({ field }) => {
                const [date = '', time = ''] = field.value ? field.value.split('T') : []
                const [minDay, minTime] = minDate.split('T')
                const [maxDay, maxTime] = maxDate.split('T')
                const timeOff = (d: string, t: string) => (d === minDay && t < minTime) || (d === maxDay && t > maxTime)
                const set = (d: string, t: string) => field.onChange(d ? `${d}T${t}` : '')
                return (
                  <div className="grid gap-3 sm:grid-cols-[1fr_10rem]">
                    <DatePicker
                      label="Date"
                      value={date}
                      min={minDay}
                      max={maxDay}
                      onChange={(d) => set(d, time && !timeOff(d, time) ? time : '')}
                      error={errors.scheduled_at?.message}
                    />
                    <Select label="Time" value={time} disabled={!date} onChange={(e) => set(date, e.target.value)} onBlur={field.onBlur}>
                      <option value="" disabled>
                        {date ? 'Pick a time' : 'Date first'}
                      </option>
                      {TIMES.map((t) => (
                        <option key={t} value={t} disabled={timeOff(date, t)}>
                          {t}
                        </option>
                      ))}
                    </Select>
                  </div>
                )
              }}
            />
            <Input label="Contact phone" type="tel" autoComplete="tel" placeholder="+977 98XXXXXXXX" {...register('contact_phone')} error={errors.contact_phone?.message} />
            <Input label="Service address" autoComplete="street-address" {...register('address')} error={errors.address?.message} />
            <Textarea label="Notes (optional)" placeholder="Anything the professional should know?" {...register('notes')} error={errors.notes?.message} />
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="secondary" onClick={() => navigate(-1)}>
                Cancel
              </Button>
              <Button type="submit" loading={mutation.isPending}>
                Confirm booking
              </Button>
            </div>
          </form>
        </Card>
      </div>
    </div>
  )
}
