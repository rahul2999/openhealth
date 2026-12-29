import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { createHash } from 'node:crypto'
import type { Term, Ontology } from '../src/lib/ontology.ts'
import type { LibraryData } from './library.ts'

const upstream =
  'https://github.com/DiseaseOntology/HumanDiseaseOntology/blob/cdfe5a384de6618e6d2dca8016d17835520448e9/src/ontology/doid.obo'
const digest =
  '10c37c09934191a3a415d7f526099a55db83b42bd48e44ccc0559e73b79e1669'
const decode = (text: string) => text.replace(/\\([":,\\])/g, '$1')

// Read only the tags used in this pinned OBO release. Never infer clinical links from prose.
export function ontology(diseases: LibraryData['diseases']): Ontology {
  const bytes = gunzipSync(readFileSync('data/ontology/doid.obo.gz'))
  if (createHash('sha256').update(bytes).digest('hex') !== digest)
    throw Error('Unexpected Disease Ontology snapshot')
  const text = bytes.toString()
  const release = text.match(/^data-version: releases\/([\d-]+)\//m)![1]
  const map = new Map<string, Term>()
  for (const stanza of text.split(/\n\n+/)) {
    if (!stanza.startsWith('[Term]\n') || /^is_obsolete: true/m.test(stanza))
      continue
    const id = stanza.match(/^id: (DOID:\d+)$/m)?.[1]
    const name = stanza.match(/^name: (.+)$/m)?.[1]
    if (!id || !name || map.has(id))
      throw Error('Invalid ontology record ' + id)
    const definition = stanza.match(/^def: "(.+)" \[(.*?)\]/m)
    const citations = (definition?.[2] ?? '')
      .split(/, (?=url:)/)
      .filter(Boolean)
      .map((s) => decode(s.replace(/^url:/, '')))
    const aliases = Array.from(
      stanza.matchAll(/^synonym: "(.*)" EXACT /gm),
      (m) => decode(m[1]),
    )
    const parents = Array.from(
      stanza.matchAll(/^is_a: (DOID:\d+)/gm),
      (m) => m[1],
    )
    const omim = Array.from(
      stanza.matchAll(/^xref: MIM:(\d+)$/gm),
      (m) => 'OMIM:' + m[1],
    )
    map.set(id, {
      omim: omim.length ? omim : undefined,
      id,
      name: decode(name),
      aliases,
      parents,
      children: [],
      definition: definition ? decode(definition[1]) : undefined,
      citations,
      source: 'https://disease-ontology.org/term/' + id + '/',
    })
  }
  for (const item of map.values())
    for (const id of item.parents) {
      const parent = map.get(id)
      if (!parent) throw Error('Missing ontology parent ' + id)
      parent.children.push(item.id)
    }
  for (const disease of diseases) {
    if (!disease.doid) continue
    const term = map.get(disease.doid)
    if (!term || term.profile)
      throw Error('Invalid or duplicate DOID for ' + disease.id)
    term.profile = disease.id
  }
  const terms = [...map.values()].sort((a, b) =>
    a.name < b.name ? -1 : a.name > b.name ? 1 : 0,
  )
  const entries = terms.filter((t) => t.id !== 'DOID:4')
  return {
    release,
    license: 'https://creativecommons.org/publicdomain/zero/1.0/',
    upstream,
    count: entries.length,
    defined: entries.filter((t) => t.definition).length,
    terms,
  }
}
