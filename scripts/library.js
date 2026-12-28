import { z } from 'zod'

const slug = z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/)
const label = z.string().trim().min(1)
const unique = (schema) =>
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

export const groups = ['diseases', 'symptoms', 'tests']
export const notice =
  'Educational drafts without clinical review. Associations are incomplete and cannot diagnose, exclude disease or recommend tests.'

export function compile(raw) {
  const data = schema.parse(raw)
  const ids = new Set()
  for (const group of groups) {
    for (const item of data[group]) {
      if (ids.has(item.id)) throw Error('Duplicate ID ' + item.id)
      ids.add(item.id)
      item.sources = item.sources.map((key) => {
        if (!Object.hasOwn(data.sources, key))
          throw Error(item.id + ': missing source ' + key)
        return data.sources[key]
      })
      if (group !== 'diseases') item.diseases = []
    }
  }
  for (const group of ['symptoms', 'tests']) {
    const lookup = new Map(data[group].map((item) => [item.id, item]))
    for (const disease of data.diseases) {
      for (const id of disease[group]) {
        if (!lookup.has(id))
          throw Error(disease.id + ': unknown ' + group + ' ID ' + id)
        lookup.get(id).diseases.push(disease.id)
      }
    }
    for (const item of data[group]) {
      if (!item.diseases.length) throw Error('Unlinked record ' + item.id)
    }
  }
  delete data.sources
  return data
}
