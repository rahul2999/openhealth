import MiniSearch from 'minisearch'
import type { Group, LibraryData } from '../../scripts/library.ts'

export type Condition = LibraryData['diseases'][number]
export type Entry = {
  [K in Group]: LibraryData[K][number] & { group: K }
}[Group]
export const groups = ['diseases', 'symptoms', 'tests', 'biomarkers'] as const
export const labels = {
  all: 'All',
  diseases: 'Conditions',
  symptoms: 'Symptoms',
  tests: 'Blood tests',
  biomarkers: 'Biomarkers',
}
export const href = (item: Entry) => '#' + item.group + '/' + item.id
export const path = (slug: string) => './api/v1/' + slug + '.json'
export const byName = (a: Entry, b: Entry) => a.name.localeCompare(b.name, 'en')

export function sharedConditions(conditions: Condition[], selected: string[]) {
  if (!selected.length) return []
  return conditions
    .filter((item) => selected.every((id) => item.symptoms.includes(id)))
    .sort((a, b) => a.name.localeCompare(b.name, 'en'))
}

export function catalog(data: LibraryData) {
  const items: Entry[] = [
    ...data.diseases.map((item) => ({ ...item, group: 'diseases' as const })),
    ...data.symptoms.map((item) => ({ ...item, group: 'symptoms' as const })),
    ...data.biomarkers.map((item) => ({
      ...item,
      group: 'biomarkers' as const,
    })),
    ...data.tests.map((item) => ({ ...item, group: 'tests' as const })),
  ].sort(byName)
  const lookup = new Map(items.map((item) => [item.id, item]))
  const index = new MiniSearch({
    fields: ['name', 'aliases', 'category', 'slug'],
  })
  index.addAll(
    items.map((i) => ({ ...i, slug: i.id, aliases: i.aliases.join(' ') })),
  )
  function search(text: string, group: keyof typeof labels) {
    const query = text.trim().toLowerCase()
    const ids = new Set(
      index
        .search(query, { prefix: true, combineWith: 'AND' })
        .map((hit) => hit.id),
    )
    return items.filter(
      (i) =>
        (group === 'all' || i.group === group) &&
        (!query ||
          ids.has(i.id) ||
          [i.name, ...i.aliases].some((value) =>
            value.toLowerCase().includes(query),
          )),
    )
  }
  function get(id: string) {
    const item = lookup.get(id)
    if (!item) throw Error('Missing library record ' + id)
    return item
  }
  return { data, lookup, get, search }
}
export type Catalog = ReturnType<typeof catalog>
