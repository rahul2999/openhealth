import type { Catalog, Entry } from './library.ts'
import type { Term } from './ontology.ts'

export type Kind = Entry['group'] | 'parents' | 'children' | 'term' | 'features'
export type Vertex = { id: string; name: string; kind: Kind }
export type Neighborhood = { center: Vertex; neighbors: Vertex[] }

export function clinicalGraph(library: Catalog, item: Entry): Neighborhood {
  const vertex = (entry: Entry) => ({
    id: entry.id,
    name: entry.name,
    kind: entry.group,
  })
  const ids =
    item.group === 'diseases'
      ? [...item.symptoms, ...item.tests]
      : item.group === 'tests'
        ? [...item.diseases, ...item.biomarkers]
        : item.group === 'biomarkers'
          ? item.tests
          : item.diseases
  return {
    center: vertex(item),
    neighbors: ids.map((id) => vertex(library.get(id))),
  }
}

export function termGraph(map: Map<string, Term>, term: Term): Neighborhood {
  return {
    center: { id: term.id, name: term.name, kind: 'term' },
    neighbors: (['parents', 'children'] as const).flatMap((kind) =>
      term[kind].map((id) => ({ id, name: map.get(id)!.name, kind })),
    ),
  }
}
