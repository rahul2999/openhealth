import { schema, type RawRecord, type RawLibrary } from '../schemas/library.ts'

export const groups = ['diseases', 'symptoms', 'tests', 'biomarkers'] as const
export const notice =
  'Educational drafts without clinical review. Associations are incomplete and cannot diagnose, exclude disease or recommend tests.'

export type Group = (typeof groups)[number]

export function compile(raw: unknown) {
  const data = schema.parse(raw)
  const ids = new Set<string>()
  function resolve<T extends RawRecord>(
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
      if (group === 'symptoms' && !item.diseases.length)
        throw Error('Unlinked record ' + item.id)
    }
    return entries
  }
  const symptoms = reverse('symptoms')
  const tests = reverse('tests').map((item) => ({
    ...item,
    biomarkers: [] as string[],
  }))
  const lookup = new Map(tests.map((t) => [t.id, t]))
  const biomarkers = data.biomarkers.map((item) => {
    for (const key of item.tests) {
      const test = lookup.get(key)
      if (!test) throw Error(item.id + ': unknown test ' + key)
      test.biomarkers.push(item.id)
    }
    return resolve(item)
  })
  return { diseases, symptoms, tests, biomarkers }
}
export type LibraryData = ReturnType<typeof compile>
