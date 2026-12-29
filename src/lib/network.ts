import type { Catalog } from './library.ts'
import type { ClinicalIndex } from './clinical.ts'
import type { Ontology } from './ontology.ts'
import type { Vertex } from './graph.ts'

export type Relation =
  'symptom' | 'test' | 'marker' | 'finding' | 'assay' | 'mapping' | 'hierarchy'
export type Link = { source: string; target: string; relation: Relation }
export type Scene = { vertices: Vertex[]; edges: Link[]; hubs: string[] }
export const verbs: Record<Relation, string> = {
  symptom: 'lists symptom',
  test: 'lists test',
  marker: 'reports',
  finding: 'has reported feature',
  assay: 'is measured by',
  mapping: 'maps to',
  hierarchy: 'is a subtype of',
}
export const edgeLabel = (edge: Link, from: string) =>
  edge.source === from
    ? verbs[edge.relation]
    : {
        symptom: 'listed for',
        test: 'listed for',
        marker: 'reported by',
        finding: 'reported for',
        assay: 'measures',
        mapping: 'maps to',
        hierarchy: 'includes',
      }[edge.relation]

export function network(
  library: Catalog,
  directory: Ontology,
  index: ClinicalIndex,
) {
  const vertices = new Map<string, Vertex>()
  const adjacency = new Map<string, Map<string, Link>>()
  const names = new Map<string, string[]>()
  function add(v: Vertex, aliases: string[] = []) {
    vertices.set(v.id, v)
    names.set(
      v.id,
      [v.name, v.id, ...aliases].map((s) => s.toLowerCase()),
    )
    adjacency.set(v.id, new Map())
  }
  const ids = new Map<string, string>()
  const codes = new Map<string, string>()
  for (const t of directory.terms) {
    if (t.id === 'DOID:4') continue
    const id = t.profile ?? t.id
    ids.set(t.id, id)
    codes.set(id, t.id)
    if (!t.profile) add({ id, name: t.name, kind: 'diseases' }, t.aliases)
  }
  for (const entry of library.lookup.values()) {
    add({ id: entry.id, kind: entry.group, name: entry.name }, entry.aliases)
  }
  for (const t of directory.terms)
    if (t.profile)
      names
        .get(t.profile)!
        .push(...[t.id, t.name, ...t.aliases].map((s) => s.toLowerCase()))
  for (const [id, name] of Object.entries(index.labels))
    add({ id, name, kind: 'features' })
  const connect = (source: string, target: string, relation: Relation) => {
    const edge = { source, target, relation }
    adjacency.get(source)!.set(target, edge)
    adjacency.get(target)!.set(source, edge)
  }
  for (const profile of library.data.diseases) {
    for (const s of profile.symptoms) connect(profile.id, s, 'symptom')
    for (const t of profile.tests) connect(profile.id, t, 'test')
  }
  for (const t of library.data.tests)
    for (const b of t.biomarkers) connect(t.id, b, 'marker')
  // Lab findings always sit between imported diseases and assays.
  for (const [id, r] of Object.entries(index.records))
    for (const h of r.findings) connect(ids.get(id)!, h, 'finding')
  for (const [h, t] of Object.entries(index.assays))
    if (vertices.has(h)) connect(h, t, 'assay')
  for (const [h, s] of Object.entries(index.symptomMap))
    if (vertices.has(h)) connect(s, h, 'mapping')
  const get = (id: string) => vertices.get(id)!
  const resolve = (id: string) => ids.get(id) ?? id
  function search(query: string, conditionsOnly = false) {
    const q = query.trim().toLowerCase()
    if (!q) return []
    const exact: Vertex[] = [],
      prefix: Vertex[] = [],
      contains: Vertex[] = []
    for (const [id, keys] of names) {
      const v = get(id)
      if (conditionsOnly && v.kind !== 'diseases') continue
      if (keys.includes(q)) exact.push(v)
      else if (keys.some((s) => s.startsWith(q))) prefix.push(v)
      else if (keys.some((s) => s.includes(q))) contains.push(v)
    }
    const order = (a: Vertex, b: Vertex) =>
      a.name.length - b.name.length || a.name.localeCompare(b.name)
    return [
      ...exact.sort(order),
      ...prefix.sort(order),
      ...contains.sort(order),
    ].slice(0, 12)
  }
  function neighbors(id: string) {
    const list = [...adjacency.get(id)!.keys()].map(get)
    // Bring direct profile links and features with assay mappings to the first page.
    const priority = (v: Vertex) =>
      v.kind === 'features' ? (index.assays[v.id] ? 1 : 2) : 0
    return list.sort((a, b) => priority(a) - priority(b))
  }
  function compare(a: string, b: string) {
    const left = neighbors(a),
      right = neighbors(b)
    return {
      shared: left.filter((v) => adjacency.get(b)!.has(v.id)),
      left: left.filter((v) => !adjacency.get(b)!.has(v.id)),
      right: right.filter((v) => !adjacency.get(a)!.has(v.id)),
    }
  }
  function path(a: string, b: string) {
    if (!vertices.has(a) || !vertices.has(b)) return []
    const queue = [a],
      via = new Map([[a, '']])
    for (let i = 0; i < queue.length && !via.has(b); i++) {
      const current = queue[i]
      for (const next of adjacency.get(current)!.keys()) {
        if (via.has(next)) continue
        via.set(next, current)
        if (next === b) break
        queue.push(next)
      }
    }
    if (!via.has(b)) return []
    const result: Vertex[] = []
    for (let id = b; id; id = via.get(id)!) result.push(get(id))
    return result.reverse()
  }
  const edge = (a: string, b: string) => adjacency.get(a)!.get(b)!
  // Build only a bounded subset for the canvas. Extra edges must exist in the source.
  function scene(
    hubs: string[],
    visible: Vertex[],
    measurements = false,
  ): Scene {
    const nodes = new Map(hubs.map((id) => [id, get(id)]))
    for (const v of visible) nodes.set(v.id, v)
    if (measurements) {
      let remaining = 5
      for (const v of visible) {
        if (v.kind !== 'tests' && v.kind !== 'features') continue
        for (const [id, e] of adjacency.get(v.id)!) {
          if (
            e.source !== v.id ||
            !['marker', 'assay'].includes(e.relation) ||
            nodes.has(id) ||
            !remaining ||
            adjacency.get(hubs[0])!.has(id)
          )
            continue
          nodes.set(id, get(id))
          remaining--
        }
      }
    }
    const edges: Link[] = []
    for (const a of nodes.keys())
      for (const b of nodes.keys()) {
        const link = edge(a, b)
        if (
          link?.source === a &&
          (hubs.length === 1 || hubs.includes(a) || hubs.includes(b))
        )
          edges.push(link)
      }
    return { vertices: [...nodes.values()], edges, hubs }
  }
  return { get, resolve, codes, search, neighbors, compare, path, edge, scene }
}
export type Network = ReturnType<typeof network>
