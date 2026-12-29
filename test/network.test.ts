import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { catalog } from '../src/lib/library.ts'
import { conditions } from '../src/lib/conditions.ts'
import { network, edgeLabel } from '../src/lib/network.ts'
import type { Ontology } from '../src/lib/ontology.ts'
import type { ClinicalIndex } from '../src/lib/clinical.ts'
import { loadLibrary } from '../scripts/load.ts'
import { compile } from '../scripts/library.ts'

const read = (path: string) =>
  JSON.parse(readFileSync('dist/api/v1/' + path + '.json', 'utf8'))
const ontology: Ontology = read('ontology')
const clinical: ClinicalIndex = read('clinical/index')
const library = catalog(compile(loadLibrary()))
const net = network(library, ontology, clinical)
test('all directory conditions and standalone profiles are available once in the library', () => {
  const list: ReturnType<typeof conditions> = read('conditions').records
  const missing = library.data.diseases.filter((d) => !d.doid).length
  assert.equal(list.length, ontology.count + missing)
  assert.equal(list.length, read('index').conditions.count)
  const ids = new Set(list.map((d) => d.id))
  assert.equal(ids.size, list.length)
  assert.equal(
    list.filter((d) => d.profile).length,
    library.data.diseases.length,
  )
  assert.ok(
    list.every((d) => d.review_status === 'unreviewed' && d.sources.length > 0),
  )
  const codes = new Set(list.map((d) => d.doid))
  assert.ok(!codes.has('DOID:4'))
  for (const t of ontology.terms)
    if (t.id !== 'DOID:4') {
      assert.ok(codes.has(t.id))
      const id = net.resolve(t.id)
      assert.ok(ids.has(id))
      assert.equal(net.codes.get(id), t.id)
    }
})
test('graph search resolves profile aliases, external identifiers, features and unlinked terms', () => {
  assert.equal(net.search('DOID:11723')[0].id, 'duchenne-muscular-dystrophy')
  assert.equal(net.search('DMD', true)[0].id, 'duchenne-muscular-dystrophy')
  assert.equal(net.search('HP:0001250')[0].name, 'Seizure')
  assert.ok(net.search('fever', true).every((t) => t.kind === 'diseases'))
  const gap = Object.keys(clinical.records).find(
    (id) =>
      !clinical.records[id].profile && !clinical.records[id].findings.length,
  )!
  assert.equal(net.get(gap).kind, 'diseases')
  assert.deepEqual(net.path(gap, 'fatigue'), [])
})
test('clinical paths retain measurement intermediates and direction of the source', () => {
  const source = Object.keys(clinical.records).find(
    (id) =>
      !clinical.records[id].profile &&
      clinical.records[id].measurements.includes('ck'),
  )!
  assert.ok(!net.edge(source, 'ck'))
  const path = net.path(source, 'ck')
  assert.equal(path.length, 3)
  assert.equal(net.edge(source, path[1].id).relation, 'finding')
  const assay = net.edge('ck', path[1].id)
  assert.equal(assay.relation, 'assay')
  assert.equal(edgeLabel(assay, 'ck'), 'measures')
  assert.deepEqual(
    net.path('type-2-diabetes', 'glycated-hemoglobin').map((v) => v.id),
    ['type-2-diabetes', 'hba1c', 'glycated-hemoglobin'],
  )
})
test('comparison partitions exact links, including shared features and distinct tests', () => {
  const a = 'hyperthyroidism',
    b = 'type-2-diabetes'
  const { shared, left, right } = net.compare(a, b)
  assert.ok(shared.some((v) => v.id === 'fatigue'))
  assert.ok(left.some((v) => v.id === 'tsh'))
  assert.ok(right.some((v) => v.id === 'hba1c'))
  assert.equal(shared.length + left.length, net.neighbors(a).length)
  assert.equal(shared.length + right.length, net.neighbors(b).length)
  for (const v of shared) assert.ok(net.edge(a, v.id) && net.edge(b, v.id))
})
test('a rendered neighborhood has bounded measurement expansion and source-backed edges', () => {
  for (const id of [
    'type-2-diabetes',
    'DOID:0051081',
    'cmp',
    'HP:0001250',
    'ck',
    'duchenne-muscular-dystrophy',
  ]) {
    const scene = net.scene([id], net.neighbors(id).slice(0, 8), true)
    assert.ok(scene.vertices.length <= 14)
    const ids = new Set(scene.vertices.map((v) => v.id))
    assert.equal(ids.size, scene.vertices.length)
    for (const e of scene.edges) {
      assert.ok(ids.has(e.source) && ids.has(e.target))
      assert.equal(net.edge(e.target, e.source), e)
      assert.ok(e.relation !== 'hierarchy')
    }
  }
})
