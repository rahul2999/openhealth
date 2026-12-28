import { z } from 'zod'

const slug = z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/)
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
const schema = z.strictObject({
  sources: z.record(
    slug,
    z.strictObject({ title: label, url: z.url({ protocol: /^https$/ }) }),
  ),
  diseases: z
    .array(
      record.extend({
        category: label,
        symptoms: unique(slug),
        tests: unique(slug),
      }),
    )
    .min(1),
  symptoms: z.array(record).min(1),
  tests: z.array(record).min(1),
})

export const groups = ['diseases', 'symptoms', 'tests'] as const
export const notice =
  'Educational drafts without clinical review. Associations are incomplete and cannot diagnose, exclude disease or recommend tests.'

export type RawLibrary = z.infer<typeof schema>
export type Group = (typeof groups)[number]

export function compile(raw: unknown) {
  const data = schema.parse(raw)
  const ids = new Set<string>()
  function resolve<T extends z.infer<typeof record>>(
    item: T,
  ): Omit<T, 'sources'> & { sources: RawLibrary['sources'][string][] } {
    if (ids.has(item.id)) throw Error('Duplicate ID ' + item.id)
    ids.add(item.id)
    const keys = item.sources
    const sources = keys.map((key) => {
      if (!Object.hasOwn(data.sources, key))
        throw Error(item.id + ': missing source ' + key)
      return data.sources[key]
    })
    return { ...item, sources }
  }
  const diseases = data.diseases.map((item) => resolve(item))
  function reverse(group: 'symptoms' | 'tests') {
    const entries = data[group].map((item) => ({
      ...resolve(item),
      diseases: [] as string[],
    }))
    const lookup = new Map(entries.map((item) => [item.id, item]))
    for (const disease of diseases) {
      for (const id of disease[group]) {
        const related = lookup.get(id)
        if (!related)
          throw Error(disease.id + ': unknown ' + group + ' ID ' + id)
        related.diseases.push(disease.id)
      }
    }
    for (const item of entries) {
      if (!item.diseases.length) throw Error('Unlinked record ' + item.id)
    }
    return entries
  }
  return { diseases, symptoms: reverse('symptoms'), tests: reverse('tests') }
}
export type LibraryData = ReturnType<typeof compile>
