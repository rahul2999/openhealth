import { mondoFindings } from '../scripts/mondo.ts'
import { definitionPhrases } from '../scripts/additional.ts'
import { parse } from 'yaml'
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
  const terms = new Map(read<Ontology>('ontology').terms.map((t) => [t.id, t]))
  const mappings = parse(
    readFileSync('data/clinical/definition-features.yaml', 'utf8'),
  )
  const mondoLines = readFileSync(
    '.clinical-cache/mondo-base.obo',
    'utf8',
  ).split(/\r?\n/)
  const chosen = parse(
    readFileSync('data/clinical/mondo-findings.yaml', 'utf8'),
  )
  const seenMondo = new Set<string>()
  const definitions = parse(
    readFileSync('data/clinical/definition-findings.yaml', 'utf8'),
  )
  const statements = parse(
    readFileSync('data/clinical/author-statements.yaml', 'utf8'),
  )
  const extra = new Set(
    readFileSync('data/clinical/dismech.tsv', 'utf8').trim().split('\n'),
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
      assert.ok(!(record.mondo && record.crossReference))
      assert.deepEqual(Object.keys(features).sort(), record.findings)
      seen.add(id)
      for (const [hp, studies] of Object.entries(features)) {
        total++
        assert.ok(index.labels[hp] && studies.length)
        for (const s of studies) {
          if (s.evidence.startsWith('MONDO_')) {
            seenMondo.add(id)
            assert.equal(chosen[id].mondo, s.disease)
            assert.equal(record.mondo, s.disease)
            assert.equal(s.reference.split(';')[0], s.disease)
            assert.ok(
              s.reference
                .split(';')
                .every((ref) => citation(ref)?.startsWith('https://')),
            )
            const selection = chosen[id].features[hp]
            const line = mondoLines[s.line - 1]
            let start = s.line - 1
            while (start > 0 && !mondoLines[start].startsWith('id: ')) start--
            assert.equal(mondoLines[start], 'id: ' + s.disease)
            if (s.evidence === 'MONDO_DEFINITION') {
              assert.ok(s.phrase)
              assert.equal(selection, s.phrase)
              assert.ok(
                line.startsWith('def: ') &&
                  line.toLowerCase().includes(selection),
              )
            } else {
              assert.equal(s.evidence, 'MONDO_FEATURE')
              assert.ok(
                line.startsWith(
                  'relationship: ' + selection.slice(1) + ' ' + hp,
                ),
              )
            }
            continue
          }
          if (s.evidence === 'DO_DEFINITION') {
            assert.equal(s.disease, id)
            assert.equal(s.reference, id)
            assert.equal(definitions[id][hp], s.phrase)
            assert.ok(
              terms
                .get(id)!
                .definition!.toLowerCase()
                .startsWith(s.phrase!, s.line - 1),
            )
            assert.ok(citation(id))
            continue
          }
          if (s.reference.startsWith('OMIM:')) {
            assert.equal(s.evidence, 'TAS')
            assert.equal(s.disease, s.reference)
            assert.equal(statements[id], s.reference)
            assert.deepEqual(terms.get(id)!.omim, [s.reference])
            assert.ok(record.mondo)
          }
          if (s.evidence === 'DO') {
            assert.equal(s.disease, id)
            assert.equal(s.reference, id)
            assert.equal(
              s.phrase,
              definitionPhrases(terms.get(id)!.definition ?? '')[s.line - 1],
            )
            assert.equal(mappings[s.phrase!], hp)
            assert.ok(citation(id))
            continue
          }
          if (s.evidence === 'DISMECH') {
            assert.equal(record.mondo, s.disease)
            assert.ok(
              extra.has(
                [id, hp, s.disease, s.file, s.line, s.reference].join('\t'),
              ),
            )
            assert.match(s.reference, /^PMID:[1-9]\d*$/)
            continue
          }
          assert.ok(record.mondo || record.crossReference)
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
  assert.equal(seenMondo.size, index.counts.withMondoFindings)
  assert.equal(seenMondo.size, Object.keys(chosen).length)
  assert.equal(seen.size, index.counts.withReportedFeatures)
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

test('supplemental statements stop at clauses and skip negative wording', () => {
  assert.deepEqual(definitionPhrases('Fever without a predicate.'), [])
  assert.deepEqual(
    definitionPhrases(
      'A disorder that has_symptom fever and headache located_in lung. Other features.',
    ),
    ['fever', 'headache'],
  )
  assert.deepEqual(
    definitionPhrases('A disorder that has_symptom no fever or chills.'),
    [],
  )
})

test('supplemental findings retain their own evidence and never create direct tests', () => {
  const r = index.records['DOID:0050025']
  assert.ok(r.measurements.includes('cbc'))
  assert.deepEqual(r.tests, [])
  assert.ok(
    read<StudyFile>(evidencePath('DOID:0050025')).records['DOID:0050025'][
      'HP:0001873'
    ].some((s) => s.reference === 'PMID:39102427' && s.evidence === 'DISMECH'),
  )
  assert.ok(
    matchAll(index.records['DOID:4885'], ['headache', 'fatigue'], index),
  )
  assert.ok(index.counts.withReportedFeatures > index.counts.withHpo)
  assert.ok(index.counts.withoutFindings < 7271)
})

test('the lab catalog keeps sourced standalone assays and direct profile links separate', () => {
  const tests = read<LibraryData['tests']>('tests')
  const markers = read<LibraryData['biomarkers']>('biomarkers')
  for (const test of tests)
    assert.ok(
      test.biomarkers.length &&
        test.sources.length &&
        test.review_status === 'draft',
    )
  for (const m of markers)
    assert.ok(m.sources.length && m.tests.length && m.review_status === 'draft')
  const cml = read<LibraryData['diseases'][number]>(
    'diseases/chronic-myeloid-leukemia',
  )
  assert.ok(
    cml.symptoms.includes('night-sweats') && cml.tests.includes('bcr-abl'),
  )
  assert.ok(cml.sources.some((s) => s.url.endsWith('/bcr-abl1-genetic-test/')))
  assert.ok(
    read<LibraryData['tests'][number]>(
      'tests/plasma-amino-acids',
    ).biomarkers.includes('leucine'),
  )
  assert.equal(index.assays['HP:0010911'], 'plasma-amino-acids')
})

test('a traceable MIM statement requires agreement between the reference, selected term and Mondo', () => {
  const term = read<Ontology>('ontology').terms.find(
    (t) => t.id === 'DOID:0111520',
  )!
  const disease = 'OMIM:609286'
  const links = new Map([[disease, { id: term.id, mondo: 'MONDO:1' }]])
  const selected = new Map([[disease, term]])
  const labels = new Map([['HP:0001250', 'Seizure']])
  function row(code = 'TAS', ref = disease, q = '', name = 'Example') {
    return [
      disease,
      name,
      q,
      'HP:0001250',
      ref,
      code,
      '',
      '',
      '',
      '',
      'P',
      '',
    ].join('\t')
  }
  const features = (text: string) =>
    annotations(text, links, labels, new Set(), selected).get(term.id)
      ?.byFeature['HP:0001250']
  assert.equal(features(row())?.length, 1)
  assert.equal(features(row('IEA')), undefined)
  assert.equal(features(row('PCS')), undefined)
  assert.equal(features(row('TAS', 'OMIM:1')), undefined)
  assert.equal(
    features(row('TAS', disease, '', 'Example susceptibility')),
    undefined,
  )
  assert.equal(features(row() + '\n' + row('TAS', disease, 'NOT')), undefined)
  assert.equal(annotations(row(), links, labels).size, 0)
  assert.equal(
    annotations(
      row(),
      new Map([[disease, { id: term.id }]]),
      labels,
      new Set(),
      selected,
    ).size,
    0,
  )
  assert.ok(index.counts.withAuthorStatements > 0)
})
test('name variants must be listed for the same unique cross-reference', () => {
  const term = read<Ontology>('ontology').terms.find(
    (t) => t.id === 'DOID:0070705',
  )!
  const pairs = { [term.id]: 'OMIM:621440' }
  const name = 'Dentin dysplasia, type IB'
  assert.equal(
    supplementalLinks([term], pairs, { [term.id]: name }).get('OMIM:621440')
      ?.name,
    name,
  )
  assert.throws(() =>
    supplementalLinks([term], pairs, {
      [term.id]: 'Dentin dysplasia, type IC',
    }),
  )
  assert.throws(() => supplementalLinks([term], {}, { [term.id]: name }))
})
test('developmental findings match plain-language selections and sourced profiles retain lab context', () => {
  assert.ok(
    matchAll(
      index.records['DOID:0061389'],
      ['low-tone', 'global-delay'],
      index,
    ),
  )
  const record = index.records['DOID:718']
  assert.ok(record.tests.includes('direct-antiglobulin'))
  assert.ok(
    read<LibraryData['diseases'][number]>(
      'diseases/' + record.profile,
    ).sources.some((s) => s.url.endsWith('003344.htm')),
  )
  assert.equal(index.assays['HP:0003540'], 'platelet-aggregation')
  assert.equal(index.assays['HP:0012202'], 'bile-acids')
  assert.equal(
    index.counts.withDirectTests +
      index.counts.withMeasurements -
      Object.values(index.records).filter(
        (r) => r.tests.length && r.measurements.length,
      ).length,
    index.counts.withAnyLabLink,
  )
})

test('Mondo imports only selected findings with matching identifiers and source text', () => {
  const raw = {
    'DOID:1': { mondo: 'MONDO:0000001', features: { 'HP:0001945': 'fever' } },
  }
  const source =
    '[Term]\nid: MONDO:0000001\ndef: "Fever and cough." [NCIT:P378, PMID:123]'
  const references: string[] = []
  function run(input = source, id = 'DOID:1', label = 'fever') {
    mondoFindings(
      input,
      new Map([['MONDO:0000001', id]]),
      new Map([
        ['HP:0001945', new Set([label])],
        ['HP:0012735', new Set(['cough'])],
      ]),
      (_, hp, s) => {
        assert.equal(hp, 'HP:0001945')
        references.push(s.reference)
      },
      raw,
    )
  }
  run()
  assert.deepEqual(references, ['MONDO:0000001;PMID:123'])
  assert.throws(() => run(source, 'DOID:2'), /mapping/)
  assert.throws(() => run(source, undefined, 'pain'), /phrase/)
  assert.throws(() => run(source.replace('Fever', 'Rash')), /phrase/)
  assert.throws(
    () => run(source.replace('0000001', '0000002')),
    /Missing Mondo/,
  )
})

test('direct test references remain separate from imported clinical findings', () => {
  const insulinoma = index.records['DOID:3892']
  assert.ok(insulinoma.symptoms.includes('palpitations'))
  assert.ok(insulinoma.tests.includes('c-peptide'))
  const profile = read<LibraryData['diseases'][number]>('diseases/insulinoma')
  assert.ok(
    profile.sources.some((s) => s.url.endsWith('/ency/article/000387.htm')),
  )
  assert.deepEqual(index.records['DOID:7475'].tests, [])
  assert.equal(index.assays['HP:0004431'], 'complement')
  assert.equal(index.assays['HP:0011043'], 'acth')
})
