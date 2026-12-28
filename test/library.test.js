import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { parse } from 'yaml'
import { compile, groups } from '../scripts/library.js'

const read = (name) => readFileSync(name, 'utf8')
const api = (path) => JSON.parse(read('dist/api/v1/' + path + '.json'))
const input = () =>
  Object.fromEntries(
    [...groups, 'sources'].map((g) => [g, parse(read('data/' + g + '.yaml'))]),
  )

test('manifest, collection files and individual records agree', () => {
  const { collections } = api('index')
  assert.deepEqual(
    collections.map((c) => c.name),
    groups,
  )
  for (const { name, count } of collections) {
    const entries = api(name)
    assert.equal(entries.length, count)
    for (const entry of entries) {
      assert.deepEqual(api(name + '/' + entry.id), entry)
      assert.ok(entry.sources.every((s) => s.url.startsWith('https://')))
    }
  }
})
test('reverse lookups agree with every forward link', () => {
  for (const [group, lookup] of [
    ['tests', 'by-test'],
    ['symptoms', 'by-symptom'],
  ]) {
    for (const record of api(group)) {
      const expected = api('diseases')
        .filter((d) => d[group].includes(record.id))
        .map((d) => d.id)
      assert.deepEqual(record.diseases, expected)
      assert.deepEqual(api(lookup + '/' + record.id).diseases, expected)
    }
  }
})
for (const [name, change, error] of [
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
  ['unknown fields', (d) => (d.tests[0].sorces = []), /Unrecognized/],
  [
    'unsupported review claims',
    (d) => (d.tests[0].review_status = 'reviewed'),
    /draft/,
  ],
]) {
  test('rejects ' + name, () => {
    const raw = input()
    change(raw)
    assert.throws(() => compile(raw), error)
  })
}
