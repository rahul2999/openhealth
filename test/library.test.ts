import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { loadLibrary } from '../scripts/load.ts'
import { compile, groups, type LibraryData } from '../scripts/library.ts'

const read = (name: string) => readFileSync(name, 'utf8')
const api = <K extends keyof LibraryData>(path: K): LibraryData[K] =>
  JSON.parse(read('dist/api/v1/' + path + '.json'))
test('manifest, collection files and individual records agree', () => {
  const { collections } = JSON.parse(read('dist/api/v1/index.json')) as {
    collections: { name: keyof LibraryData; count: number }[]
  }
  assert.deepEqual(
    collections.map((c) => c.name),
    groups,
  )
  for (const { name, count } of collections) {
    const entries = api(name)
    assert.equal(entries.length, count)
    for (const entry of entries) {
      assert.deepEqual(
        JSON.parse(read('dist/api/v1/' + name + '/' + entry.id + '.json')),
        entry,
      )
      assert.ok(entry.sources.every((s) => s.url.startsWith('https://')))
    }
  }
})
test('reverse lookups agree with every forward link', () => {
  for (const [group, lookup] of [
    ['tests', 'by-test'],
    ['symptoms', 'by-symptom'],
  ] as const) {
    for (const record of api(group)) {
      const expected = api('diseases')
        .filter((d) => d[group].includes(record.id))
        .map((d) => d.id)
      assert.deepEqual(record.diseases, expected)
      assert.deepEqual(
        JSON.parse(read('dist/api/v1/' + lookup + '/' + record.id + '.json'))
          .diseases,
        expected,
      )
    }
  }
})
const cases: [string, (d: ReturnType<typeof loadLibrary>) => void, RegExp][] = [
  [
    'unknown symptoms',
    (d) => d.diseases[0].symptoms.push('missing'),
    /unknown symptoms/,
  ],
  ['duplicate IDs', (d) => d.tests.push(d.tests[0]), /Duplicate ID/],
  [
    'invalid sources',
    (d) => d.tests[0].sources.push('invalid'),
    /missing source/,
  ],
  [
    'duplicate links',
    (d) => d.diseases[0].tests.push(d.diseases[0].tests[0]),
    /Duplicate value/,
  ],
  [
    'unknown fields',
    (d) => Object.assign(d.tests[0], { sorces: [] }),
    /Unrecognized/,
  ],
  [
    'unsupported review claims',
    (d) => Object.assign(d.tests[0], { review_status: 'reviewed' }),
    /draft/,
  ],
]
for (const [name, change, error] of cases) {
  test('rejects ' + name, () => {
    const raw = loadLibrary()
    change(raw)
    assert.throws(() => compile(raw), error)
  })
}
