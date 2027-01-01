import { readFileSync } from 'node:fs'
import { parse } from 'yaml'
import { z } from 'zod'
import type { Study } from '../src/lib/clinical.ts'

// Only the selected pairs can be imported. A shared label never joins diseases.
const selection = z.record(
  z.string().regex(/^DOID:\d+$/),
  z.strictObject({
    mondo: z.string().regex(/^MONDO:\d{7}$/),
    features: z.record(
      z.string().regex(/^HP:\d{7}$/),
      z.union([
        z.enum(['@disease_has_feature', '@disease_has_major_feature']),
        z
          .string()
          .min(4)
          .regex(/^[a-z0-9 -]+$/),
      ]),
    ),
  }),
)
const empty = { frequency: '', onset: '', sex: '', modifier: '' }

export function mondoFindings(
  source: string,
  eligible: Map<string, string>,
  names: Map<string, Set<string>>,
  add: (id: string, hp: string, study: Study) => void,
  raw: unknown = parse(
    readFileSync('data/clinical/mondo-findings.yaml', 'utf8'),
  ),
) {
  const chosen = selection.parse(raw)
  const pending = new Map<string, Map<string, string>>()
  for (const [id, { mondo, features }] of Object.entries(chosen)) {
    if (eligible.get(mondo) !== id || !Object.keys(features).length)
      throw Error('Invalid Mondo mapping ' + id)
    pending.set(mondo, new Map(Object.entries(features)))
  }

  let mondo = ''
  for (const [i, line] of source.split(/\r?\n/).entries()) {
    if (line.startsWith('[')) mondo = ''
    if (line.startsWith('id: ')) mondo = line.slice(4)
    const wanted = pending.get(mondo)
    if (!wanted?.size) continue
    const id = eligible.get(mondo)!
    const relation = line.match(
      /^relationship: (disease_has_feature|disease_has_major_feature) (HP:\d{7})(?: |$)/,
    )
    if (relation && wanted.get(relation[2]) === '@' + relation[1]) {
      add(id, relation[2], {
        ...empty,
        evidence: 'MONDO_FEATURE',
        disease: mondo,
        reference: mondo,
        line: i + 1,
      })
      wanted.delete(relation[2])
    }

    const def = line.match(/^def: "(.+)" \[(.*?)\]/)
    if (!def) continue
    const references = def[2]
      .split(/, */)
      .filter((r) => /^(NCIT:C|MESH:D|PMID:|Orphanet:)\d+$/.test(r))
      .map((r) => r.replace('Orphanet:', 'ORPHA:'))
    for (const [hp, phrase] of wanted) {
      if (phrase.startsWith('@')) continue
      if (
        !names.get(hp)?.has(phrase) ||
        !new RegExp('\\b' + phrase + '\\b', 'i').test(def[1])
      )
        throw Error('Mismatched Mondo phrase ' + id + ' ' + hp + ' ' + phrase)
      add(id, hp, {
        ...empty,
        evidence: 'MONDO_DEFINITION',
        disease: mondo,
        reference: [...new Set([mondo, ...references])].join(';'),
        line: i + 1,
        phrase,
      })
      wanted.delete(hp)
    }
  }
  for (const [id, missing] of pending) {
    if (missing.size)
      throw Error(
        'Missing Mondo evidence ' + id + ' ' + [...missing.keys()].join(', '),
      )
  }
}
