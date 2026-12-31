import {
  readFileSync,
  writeFileSync,
  mkdirSync,
  readdirSync,
  existsSync,
} from 'node:fs'
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { parse } from 'yaml'
import { release } from './releases.ts'
import { crosswalk, annotations } from './clinical.ts'
import { ontology } from './ontology.ts'

// Optional refresh. The site builds from the compact, identifier-only extract.
const tag = 'v0.1.51'
const archive = '.clinical-cache/dismech-' + tag + '.zip'
mkdirSync('.clinical-cache', { recursive: true })
if (!existsSync(archive)) {
  const response = await fetch(
    'https://github.com/monarch-initiative/dismech/releases/download/' +
      tag +
      '/kb.zip',
  )
  if (!response.ok) throw Error('Missing DisMech release')
  writeFileSync(archive, Buffer.from(await response.arrayBuffer()))
}
if (
  createHash('sha256').update(readFileSync(archive)).digest('hex') !==
  '04223be6c555e6e9e107b97129fa219bc02473c11f7a9a3a748511813e19e7da'
)
  throw Error('DisMech release hash mismatch')
const root = '.clinical-cache/dismech-' + tag
execFileSync('unzip', ['-qo', archive, 'kb/disorders/*.yaml', '-d', root])
const dir = root + '/kb/disorders/'
const eligible = new Map<string, string>()
const links = crosswalk(
  await release('mappings'),
  new Set(ontology([]).terms.map((t) => t.id)),
  new Map(),
  eligible,
)
const labels = new Map<string, string>()
const synonyms = new Map<string, string[]>()
for (const stanza of (await release('vocabulary')).split('\n\n')) {
  const id = stanza.match(/^id: (HP:\d+)$/m)?.[1],
    name = stanza.match(/^name: (.+)$/m)?.[1]
  if (!id || !name || /^is_obsolete: true/m.test(stanza)) continue
  labels.set(id, name)
  synonyms.set(
    id,
    [
      name,
      ...Array.from(
        stanza.matchAll(/^synonym: "([^"]+)" EXACT /gm),
        (m) => m[1],
      ),
    ].filter((s) => s.length >= 4 && !/^[A-Z0-9 -]+$/.test(s)),
  )
}
const excluded = new Set<string>()
const covered = annotations(
  await release('annotations'),
  links,
  labels,
  excluded,
)
const occurrences = new Map<string, string[]>()
const normalize = (s: string) =>
  ' ' +
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim() +
  ' '
for (const file of readdirSync(dir).sort()) {
  const text = readFileSync(dir + file, 'utf8')
  const m = text.match(
    /^disease_term:\n(?: .+\n){0,5}    id: (MONDO:\d+)/m,
  )?.[1]
  const id = m && eligible.get(m)
  if (!m || !id || Object.keys(covered.get(id)?.byFeature ?? {}).length)
    continue
  const doc = parse(text)
  if (doc.disease_term?.term?.id !== m || !Array.isArray(doc.phenotypes))
    continue
  const rows: string[] = []
  for (const [i, p] of doc.phenotypes.entries()) {
    const h = p.phenotype_term?.term?.id
    if (
      !labels.has(h) ||
      p.subtype ||
      p.subtypes ||
      p.reports_on ||
      p.phenotype_contexts ||
      p.context ||
      !Array.isArray(p.evidence)
    )
      continue
    if (
      p.frequency === 'EXCLUDED' ||
      /^0(?:\.0+)?(?:\/\d+|%)?$/.test(p.frequency) ||
      p.evidence.some((e: { supports: string }) => e.supports === 'REFUTE')
    ) {
      excluded.add(id + '|' + h)
      continue
    }
    for (const e of p.evidence) {
      if (
        e.supports !== 'SUPPORT' ||
        e.evidence_source !== 'HUMAN_CLINICAL' ||
        !/^PMID:[1-9]\d*$/.test(e.reference) ||
        typeof e.snippet !== 'string'
      )
        continue
      const words = normalize(e.snippet)
      if (
        /\b(no|not|without|absent|absence|denied|negative|lacked|controls|unaffected|mice|murine|rats)\b/.test(
          words,
        )
      )
        continue
      if (!synonyms.get(h)?.some((term) => words.includes(normalize(term))))
        continue
      rows.push([id, h, m, file, i + 1, e.reference].join('\t'))
    }
  }
  if (occurrences.has(id)) occurrences.set(id, [])
  else occurrences.set(id, rows)
}
const rows = [...new Set([...occurrences.values()].flat())]
  .filter((s) => !excluded.has(s.split('\t').slice(0, 2).join('|')))
  .sort()
writeFileSync('data/clinical/dismech.tsv', rows.join('\n') + '\n')
console.log(rows.length, 'source links')
