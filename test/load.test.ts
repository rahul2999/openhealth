import assert from 'node:assert/strict'
import { cpSync, mkdtempSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test, type TestContext } from 'node:test'
import { loadLibrary } from '../scripts/load.ts'
import { compile } from '../scripts/library.ts'

function fixture(t: TestContext) {
  const root = mkdtempSync(join(tmpdir(), 'openhealth-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  cpSync('data', root, { recursive: true })
  return root
}

test('loads a new condition in a specialty without editing a registry', (t) => {
  const root = fixture(t)
  writeFileSync(
    join(root, 'diseases', 'neurological', 'example.yaml'),
    `
id: example
name: Example
aliases: [Fixture]
summary: Synthetic record for the loader test.
category: Example
review_status: draft
sources: [hypo]
symptoms: [fatigue]
tests: [tsh]
`,
  )
  const data = compile(loadLibrary(root))
  assert.ok(data.diseases.some((d) => d.id === 'example'))
  assert.ok(
    data.tests.find((d) => d.id === 'tsh')?.diseases.includes('example'),
  )
  assert.ok(data.diseases.every((d) => !('order' in d)))
})

test('rejects a filename that differs from its ID', (t) => {
  const root = fixture(t)
  renameSync(
    join(root, 'symptoms/fatigue.yaml'),
    join(root, 'symptoms/tired.yaml'),
  )
  assert.throws(() => loadLibrary(root), /tired.yaml.*fatigue.yaml/)
})

test('reports the path of malformed source files', (t) => {
  const root = fixture(t)
  writeFileSync(join(root, 'references/example.yaml'), 'title: missing URL')
  assert.throws(() => loadLibrary(root), /example.yaml/)
})
