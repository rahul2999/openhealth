import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import {
  annotations,
  crosswalk,
  supplementalLinks,
} from '../scripts/clinical.ts'
import {
  citation,
  evidencePath,
  matchAll,
  type ClinicalIndex,
  type StudyFile,
} from '../src/lib/clinical.ts'
import type { Ontology } from '../src/lib/ontology.ts'
import type { LibraryData } from '../scripts/library.ts'
const read = <T>(key: string): T =>
  JSON.parse(readFileSync('public/api/v1/' + key + '.json', 'utf8'))
const index = read<ClinicalIndex>('clinical/index')

test('each non-root term has an honest clinical record, including gaps', () => {
  const terms = read<Ontology>('ontology').terms.filter(
    (t) => t.id !== 'DOID:4',
  )
  const diseases = read<LibraryData['diseases']>('diseases')
  const tests = read<LibraryData['tests']>('tests')
  assert.deepEqual(
    Object.keys(index.records),
    terms.map((t) => t.id),
  )
  assert.deepEqual(
    index.counts,
    read<{ clinical: ClinicalIndex }>('index').clinical.counts,
  )
  assert.equal(index.counts.terms, terms.length)
  assert.equal(
    index.counts.withFindings + index.counts.withoutFindings,
    terms.length,
  )
  assert.equal(
    index.counts.withAnyLabLink + index.counts.withoutLabLinks,
    terms.length,
  )
  const used = new Set<string>()
  for (const term of terms) {
    const record = index.records[term.id]
    const disease = diseases.find((d) => d.doid === term.id)
    assert.equal(record.profile, disease?.id)
    if (disease) assert.ok(disease.sources.length)
    assert.deepEqual(record.symptoms, disease?.symptoms ?? [])
    assert.deepEqual(record.tests, disease?.tests ?? [])
    assert.deepEqual(record.measurements, [
      ...new Set(record.findings.map((h) => index.assays[h]).filter(Boolean)),
    ])
    for (const id of record.measurements) used.add(id)
  }
  for (const id of Object.values(index.assays)) {
    assert.ok(used.has(id))
    assert.ok(tests.find((t) => t.id === id)?.sources.length)
  }
})

test('every imported feature has traceable evidence from the pinned source row', () => {
  const lines = readFileSync('.clinical-cache/phenotype.hpoa', 'utf8').split(
    /\r?\n/,
  )
  const seen = new Set<string>()
  let total = 0
  const dir = 'clinical/evidence/'
  for (const file of readdirSync('public/api/v1/' + dir)) {
    const key = dir + file.replace(/\.json$/, '')
    const shard = read<StudyFile>(key)
    for (const [id, features] of Object.entries(shard.records)) {
      assert.equal(evidencePath(id), key)
      const record = index.records[id]
      assert.ok(!!record.mondo !== !!record.crossReference)
      assert.deepEqual(Object.keys(features).sort(), record.findings)
      seen.add(id)
      for (const [hp, studies] of Object.entries(features)) {
        total++
        assert.ok(index.labels[hp] && studies.length)
        for (const s of studies) {
          if (record.crossReference)
            assert.equal(s.disease, record.crossReference)
          const [
            disease,
            ,
            qualifier,
            feature,
            ref,
            code,
            onset,
            frequency,
            sex,
            modifier,
            aspect,
          ] = lines[s.line - 1].split('\t')
          assert.deepEqual(
            [
              disease,
              qualifier,
              feature,
              ref,
              code,
              onset,
              frequency,
              sex,
              modifier,
              aspect,
            ],
            [
              s.disease,
              '',
              hp,
              s.reference,
              s.evidence,
              s.onset,
              s.frequency,
              s.sex,
              s.modifier,
              'P',
            ],
          )
          assert.ok(['PCS', 'TAS'].includes(s.evidence))
          assert.ok(
            s.reference
              .split(';')
              .every((r) => citation(r)?.startsWith('https://')),
          )
        }
      }
    }
  }
  for (const [id, r] of Object.entries(index.records))
    assert.equal(seen.has(id), !!r.findings.length)
  assert.equal(total, index.counts.associations)
  assert.ok(total > 120000)
  assert.equal(seen.size, index.counts.withHpo)
})

test('ignore ambiguous, obsolete and non-exact disease mappings', () => {
  const stanza = (n: number, doid: number, extra = '') =>
    '[Term]\nid: MONDO:' +
    n +
    '\nproperty_value: skos:exactMatch DOID:' +
    doid +
    '\nproperty_value: skos:exactMatch https://omim.org/entry/' +
    n +
    '\n' +
    extra
  const links = crosswalk(
    [
      stanza(1, 1),
      stanza(2, 2),
      stanza(3, 2),
      stanza(4, 3, 'is_obsolete: true'),
      stanza(5, 4, 'subset: disease_grouping'),
      stanza(6, 5, 'property_value: skos:closeMatch Orphanet:4'),
    ].join('\n\n'),
    new Set(['DOID:1', 'DOID:2', 'DOID:3', 'DOID:4', 'DOID:5']),
  )
  assert.deepEqual([...links.keys()], ['OMIM:1', 'OMIM:6'])
})
test('exclude contradicted features, zero frequency and missing reference IDs', () => {
  const line = (qualifier = '', frequency = '', ref = 'PMID:123') =>
    [
      'OMIM:1',
      'Example',
      qualifier,
      'HP:1',
      ref,
      'PCS',
      '',
      frequency,
      '',
      '',
      'P',
      '',
    ].join('\t')
  const parse = (input: string) =>
    annotations(
      input,
      new Map([['OMIM:1', { id: 'DOID:1', mondo: 'MONDO:1' }]]),
      new Map([['HP:1', 'Example']]),
    ).get('DOID:1')?.byFeature['HP:1']
  assert.ok(parse(line()))
  for (const neg of [
    line('NOT'),
    line('', 'HP:0040285'),
    line('', '0/12'),
    line('', '0%'),
  ])
    assert.equal(parse(neg + '\n' + line()), undefined)
  assert.equal(parse(line('', '', '')), undefined)
  assert.equal(parse(line().replace('PCS', 'IEA')), undefined)
  assert.equal(parse(line('', '', 'OMIM:123')), undefined)
  assert.equal(evidencePath('DOID:5'), 'clinical/evidence/05')
})
test('exact HPO features and authored symptoms combine by intersection', () => {
  const record = index.records['DOID:11723']
  assert.ok(record.tests.includes('ck'))
  assert.ok(record.measurements.includes('ck'))
  assert.ok(matchAll(record, ['muscle-weakness', 'HP:0003236'], index))
  assert.ok(!matchAll(record, ['HP:0003236', 'HP:9999999'], index))
  assert.ok(!matchAll(record, [], index))
  const indirect = Object.values(index.records).find(
    (r) => r.measurements.includes('ck') && !r.profile,
  )
  assert.deepEqual(indirect?.tests, [])
})

test('supplemental links require an explicit unique identifier and an exact disease name', () => {
  const term = {
    id: 'DOID:1',
    name: 'Example',
    source: '',
    aliases: [],
    citations: [],
    parents: [],
    children: [],
    omim: ['OMIM:1'],
  }
  const pairs = { 'DOID:1': 'OMIM:1' }
  const valid = new Set([term.id])
  const extra = supplementalLinks([term], pairs)
  assert.throws(() =>
    supplementalLinks([term, { ...term, id: 'DOID:2' }], pairs),
  )
  assert.throws(() =>
    supplementalLinks([{ ...term, children: ['DOID:3'] }], pairs),
  )
  assert.throws(() =>
    crosswalk(
      '[Term]\nid: MONDO:1\nproperty_value: skos:exactMatch DOID:1',
      valid,
      extra,
    ),
  )
  const links = crosswalk('', valid, extra)
  const line = 'OMIM:1\tOther\t\tHP:1\tPMID:123\tPCS\t\t\t\t\tP'
  assert.throws(() => annotations(line, links, new Map([['HP:1', 'Example']])))
})
