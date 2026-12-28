import { z } from 'zod'

export const slug = z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/)
const label = z.string().trim().min(1)
const unique = (schema: z.ZodString) =>
  z
    .array(schema)
    .min(1)
    .refine(
      (values) => new Set(values).size === values.length,
      'Duplicate value',
    )
const record = z.strictObject({
  id: slug,
  name: label,
  aliases: unique(label),
  summary: label,
  review_status: z.literal('draft'),
  sources: unique(slug),
})
export const schema = z.strictObject({
  sources: z.record(
    slug,
    z.strictObject({ title: label, url: z.url({ protocol: /^https$/ }) }),
  ),
  diseases: z
    .array(
      record.extend({
        category: label,
        doid: z
          .string()
          .regex(/^DOID:\d+$/)
          .optional(),
        symptoms: unique(slug),
        tests: z
          .array(slug)
          .refine((ids) => new Set(ids).size === ids.length, 'Duplicate value'),
      }),
    )
    .min(1),
  symptoms: z.array(record).min(1),
  tests: z.array(record).min(1),
  biomarkers: z.array(record.extend({ tests: unique(slug) })).min(1),
})

export type RawLibrary = z.infer<typeof schema>
export type RawRecord = z.infer<typeof record>
