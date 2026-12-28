import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import type { Ontology } from '../src/lib/ontology.ts'
import { catalog } from '../src/lib/library.ts'
import { clinicalGraph, termGraph } from '../src/lib/graph.ts'
import { loadLibrary } from '../scripts/load.ts'
import { compile } from '../scripts/library.ts'

const directory: Ontology = JSON.parse(
  readFileSync('dist/api/v1/ontology.json', 'utf8'),
)
const terms = new Map(directory.terms.map((t) => [t.id, t]))
const library = catalog(compile(loadLibrary()))

test('directory counts exclude the root and every term points to its own source', () => {
  assert.equal(terms.size, directory.terms.length)
  assert.equal(directory.count, terms.size - 1)
  assert.ok(directory.defined >= 10000)
  assert.equal(
    directory.defined,
    directory.terms.filter((t) => t.definition && t.id !== 'DOID:4').length,
  )
  for (const term of terms.values()) {
    assert.equal(
      term.source,
      'https://disease-ontology.org/term/' + term.id + '/',
    )
    if (term.definition) assert.ok(term.citations.length)
    for (const parent of term.parents)
      assert.ok(terms.get(parent)?.children.includes(term.id))
    if (term.profile)
      assert.equal(
        library.data.diseases.find((d) => d.id === term.profile)?.doid,
        term.id,
      )
  }
})
test('each term can be reached from the root', () => {
  const seen = new Set(['DOID:4'])
  for (const id of seen)
    for (const child of terms.get(id)!.children) seen.add(child)
  assert.equal(seen.size, terms.size)
})
test('the two graph modes expose different relationships', () => {
  const term = terms.get('DOID:7148')!
  const graph = termGraph(terms, term)
  assert.ok(graph.neighbors.length > 0)
  assert.ok(graph.neighbors.every((v) => terms.has(v.id)))
  const record = clinicalGraph(library, library.get(term.profile!))
  assert.ok(record.neighbors.some((v) => v.id === 'anti-ccp'))
  assert.ok(record.neighbors.every((v) => !terms.has(v.id)))
})
test('all clinical graph links work in both directions', () => {
  for (const entry of library.lookup.values()) {
    const { neighbors } = clinicalGraph(library, entry)
    assert.ok(neighbors.length)
    for (const n of neighbors) {
      const back = clinicalGraph(library, library.get(n.id))
      assert.ok(back.neighbors.some((v) => v.id === entry.id))
    }
  }
  assert.equal(
    library.data.tests.find((t) => t.id === 'cmp')?.biomarkers.length,
    14,
  )
})
test('marker tests must exist and profiles can omit unsupported test links', () => {
  const raw = loadLibrary()
  assert.ok(raw.diseases.some((d) => !d.tests.length))
  raw.biomarkers[0].tests.push('missing')
  assert.throws(() => compile(raw), /unknown test/)
})
