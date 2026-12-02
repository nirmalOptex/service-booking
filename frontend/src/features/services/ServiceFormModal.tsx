import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { servicesApi } from '@/api/endpoints'
import type { Service } from '@/api/types'
import { Alert, Button, Input, Modal, Textarea, useToast } from '@/components/ui'
import { applyServerErrors } from '@/lib/forms'

const schema = z.object({
  name: z.string().trim().min(2, 'Name is required.').max(120),
  category: z.string().trim().min(2, 'Category is required.').max(60),
  description: z.string().max(5000),
  price: z
    .string()
    .regex(/^\d{1,8}(\.\d{1,2})?$/, 'Enter a price like 49 or 49.99.'),
  duration_minutes: z.coerce.number<string>().int('Whole minutes only.').min(1, 'Must be at least 1 minute.').max(1440),
  is_active: z.boolean(),
})
type FormInput = z.input<typeof schema>
type FormValues = z.output<typeof schema>

const empty: FormInput = { name: '', category: '', description: '', price: '', duration_minutes: '60', is_active: true }

interface Props {
  open: boolean
  service: Service | null
  categories: string[]
  onClose: () => void
}

export function ServiceFormModal({ open, service, categories, onClose }: Props) {
  const queryClient = useQueryClient()
  const toast = useToast()
  const [formError, setFormError] = useState<string | null>(null)
  // The parent remounts this component (via `key`) each time it opens, so defaults are fresh.
  const { register, handleSubmit, setError, formState } = useForm<FormInput, unknown, FormValues>({
    resolver: zodResolver(schema),
    defaultValues: service ? { ...service, duration_minutes: String(service.duration_minutes) } : empty,
  })
  const { errors } = formState

  const mutation = useMutation({
    mutationFn: (values: FormValues) => (service ? servicesApi.update(service.id, values) : servicesApi.create(values)),
    onSuccess: (saved) => {
      queryClient.invalidateQueries({ queryKey: ['services'] })
      queryClient.invalidateQueries({ queryKey: ['service-categories'] })
      queryClient.setQueryData(['service', saved.id], saved)
      toast(service ? 'Service updated.' : 'Service created.')
      onClose()
    },
    onError: (err) =>
      setFormError(applyServerErrors(err, setError, ['name', 'category', 'description', 'price', 'duration_minutes'])),
  })

  return (
    <Modal
      open={open}
      title={service ? 'Edit service' : 'New service'}
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form="service-form" loading={mutation.isPending}>
            {service ? 'Save changes' : 'Create service'}
          </Button>
        </>
      }
    >
      <form id="service-form" className="space-y-4" noValidate onSubmit={handleSubmit((v) => mutation.mutate(v))}>
        {formError && <Alert>{formError}</Alert>}
        <Input label="Name" {...register('name')} error={errors.name?.message} />
        <Input label="Category" list="service-categories" {...register('category')} error={errors.category?.message} />
        <datalist id="service-categories">
          {categories.map((c) => (
            <option key={c} value={c} />
          ))}
        </datalist>
        <div className="grid grid-cols-2 gap-3">
          <Input label="Price ($)" inputMode="decimal" {...register('price')} error={errors.price?.message} />
          <Input label="Duration (minutes)" type="number" min={1} {...register('duration_minutes')} error={errors.duration_minutes?.message} />
        </div>
        <Textarea label="Description" rows={4} {...register('description')} error={errors.description?.message} />
        <label className="flex items-center gap-2 text-sm text-slate-700">
          <input type="checkbox" className="size-4 rounded border-slate-300" {...register('is_active')} />
          Available for booking
        </label>
      </form>
    </Modal>
  )
}
