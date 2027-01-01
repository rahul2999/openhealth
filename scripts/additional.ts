import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { parse } from 'yaml'
import { z } from 'zod'
import type { Term } from '../src/lib/ontology.ts'
import type { Study } from '../src/lib/clinical.ts'
import { mondoFindings } from './mondo.ts'
import type { annotations } from './clinical.ts'

export function definitionPhrases(definition: string) {
  const terms: string[] = []
  // Exact clauses only. Stop at the next ontology predicate or sentence.
  for (const match of definition.matchAll(/\bhas_symptom ([^.]+)/g)) {
    const clause = match[1].split(/\b(?!has_symptom\b)[a-z]+_[a-z_]+\b/)[0]
    if (/\b(no|not|without|absence of|lacks?)\b/i.test(clause)) continue
    for (const token of clause.split(/, | and | or |; /)) {
      const value = token
        .trim()
        .toLowerCase()
        .replace(/^(?:(?:and|or|has_symptom) )+/, '')
      if (value) terms.push(value)
    }
  }
  return terms
}
export function additional(
  terms: Term[],
  rows: ReturnType<typeof annotations>,
  eligible: Map<string, string>,
  hp: Map<string, string>,
  excluded: Set<string>,
  synonyms: Map<string, Set<string>>,
  mondoSource: string,
) {
  const author = new Set<string>()
  for (const [id, r] of rows) {
    if (
      Object.values(r.byFeature).some((studies) =>
        studies.some((s) => s.reference.startsWith('OMIM:')),
      )
    )
      author.add(id)
  }
  const existing = new Set(
    [...rows]
      .filter(([id, r]) => !author.has(id) && Object.keys(r.byFeature).length)
      .map(([id]) => id),
  )
  const normalize = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '')
  const valid = new Map(
    terms.map((t) => [t.id, new Set([t.name, ...t.aliases].map(normalize))]),
  )
  const phrases = z
    .record(z.string(), z.string().regex(/^HP:\d{7}$/))
    .parse(
      parse(readFileSync('data/clinical/definition-features.yaml', 'utf8')),
    )
  const definitions = z
    .record(
      z.string().regex(/^DOID:\d+$/),
      z.record(
        z.string().regex(/^HP:\d{7}$/),
        z
          .string()
          .min(4)
          .regex(/^[a-z0-9 -]+$/),
      ),
    )
    .parse(
      parse(readFileSync('data/clinical/definition-findings.yaml', 'utf8')),
    )
  for (const id of Object.keys(definitions))
    if (!valid.has(id)) throw Error('Unknown definition ' + id)
  const source = readFileSync('data/clinical/dismech.tsv', 'utf8')
  if (
    createHash('sha256').update(source).digest('hex') !==
    '2f4d73ed8115f3be9a09b53d74a928ba190866f8c4c9df6993ddf43c0261659a'
  )
    throw Error('Verify DisMech extract and digest')
  const added = {
    mondo: new Set<string>(),
    definitions: new Set<string>(),
    dismech: new Set<string>(),
  }
  function add(id: string, h: string, study: Study) {
    if (!valid.has(id) || !hp.has(h))
      throw Error('Unknown evidence endpoint ' + id + ' ' + h)
    if (
      valid.get(id)!.has(normalize(hp.get(h)!)) ||
      existing.has(id) ||
      excluded.has(id + '|' + h)
    )
      return
    if (!rows.has(id)) rows.set(id, { byFeature: {} })
    const row = rows.get(id)!
    if (study.evidence.startsWith('MONDO_')) {
      if (row.crossReference || (row.mondo && row.mondo !== study.disease))
        throw Error('Conflicting Mondo source ' + id)
      row.mondo = study.disease
      added.mondo.add(id)
    } else if (study.evidence === 'DISMECH') {
      row.mondo = study.disease
      added.dismech.add(id)
    } else added.definitions.add(id)
    const entries = (row.byFeature[h] ??= [])
    if (!entries.some((s) => s.reference === study.reference))
      entries.push(study)
  }
  const empty = { frequency: '', onset: '', sex: '', modifier: '' }
  for (const line of source.trim().split('\n')) {
    const [id, h, disease, file, n, reference] = line.split('\t')
    if (
      eligible.get(disease) !== id ||
      !/^[1-9]\d*$/.test(n) ||
      !/^PMID:[1-9]\d*$/.test(reference) ||
      file.includes('/') ||
      !file.endsWith('.yaml')
    )
      throw Error('Invalid DisMech evidence ' + line)
    add(id, h, {
      ...empty,
      line: Number(n),
      disease,
      reference,
      evidence: 'DISMECH',
      file,
    })
  }
  for (const term of terms) {
    // Only explicitly selected pairs from this exact definition. Never infer
    // an association just because a word appears in another description.
    const definition = term.definition?.toLowerCase() ?? ''
    for (const [h, phrase] of Object.entries(definitions[term.id] ?? {})) {
      const offset = definition.search(new RegExp('\\b' + phrase + '\\b'))
      if (offset < 0 || !synonyms.get(h)?.has(phrase))
        throw Error(
          'Check definition phrase ' + term.id + ' ' + h + ' ' + phrase,
        )
      add(term.id, h, {
        ...empty,
        line: offset + 1,
        disease: term.id,
        reference: term.id,
        evidence: 'DO_DEFINITION',
        phrase,
      })
    }
    for (const [i, phrase] of definitionPhrases(
      term.definition ?? '',
    ).entries()) {
      if (!Object.hasOwn(phrases, phrase)) continue
      add(term.id, phrases[phrase], {
        ...empty,
        line: i + 1,
        disease: term.id,
        reference: term.id,
        evidence: 'DO',
        phrase,
      })
    }
  }
  mondoFindings(mondoSource, eligible, synonyms, add)
  return {
    withMondoFindings: added.mondo.size,
    withDefinitionFeatures: added.definitions.size,
    withDismech: added.dismech.size,
    withHpo: existing.size + author.size,
    withAuthorStatements: author.size,
  }
}
