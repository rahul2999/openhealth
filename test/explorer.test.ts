import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { sharedConditions } from '../src/lib/library.ts'

import type { LibraryData } from '../scripts/library.ts'
const load = <K extends keyof LibraryData>(name: K): LibraryData[K] =>
  JSON.parse(readFileSync('dist/api/v1/' + name + '.json', 'utf8'))
const conditions = load('diseases')
const tests = new Set(load('tests').map((t) => t.id))
const select = (...ids: string[]) => sharedConditions(conditions, ids)

test('nothing is suggested before selection', () => {
  assert.deepEqual(select(), [])
})
test('a single selection agrees with its reverse lookup', () => {
  for (const symptom of load('symptoms')) {
    assert.deepEqual(
      select(symptom.id)
        .map((d) => d.id)
        .sort(),
      symptom.diseases.sort(),
    )
  }
})
test('shared results preserve separate linked blood tests', () => {
  const matches = select('fatigue', 'increased-appetite')
  assert.deepEqual(matches, select('increased-appetite', 'fatigue'))
  assert.deepEqual(
    matches.map((d) => [d.id, d.tests]),
    [
      ['graves-disease', ['tsh', 'free-t4']],
      ['hyperthyroidism', ['tsh', 'free-t4']],
      ['type-1-diabetes', ['blood-glucose', 'hba1c']],
      ['type-2-diabetes', ['hba1c', 'blood-glucose']],
    ],
  )
  assert.ok(matches.every((d) => d.tests.every((id) => tests.has(id))))
})
test('a third symptom narrows results and unrelated selections never fall back to partial matches', () => {
  assert.deepEqual(
    select('fatigue', 'increased-appetite', 'thirst').map((d) => d.id),
    ['type-1-diabetes', 'type-2-diabetes'],
  )
  assert.deepEqual(select('thirst', 'cold-intolerance'), [])
})
