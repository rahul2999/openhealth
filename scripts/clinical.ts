import { readFileSync, mkdirSync, writeFileSync } from 'node:fs'
import { parse } from 'yaml'
import { z } from 'zod'
import type { LibraryData } from './library.ts'
import type { Ontology, Term } from '../src/lib/ontology.ts'
import {
  evidencePath,
  type ClinicalIndex,
  type Study,
  type StudyFile,
} from '../src/lib/clinical.ts'
import { additional } from './additional.ts'
import { sources, release } from './releases.ts'

const attribution =
  'This service uses the Human Phenotype Ontology (2026-12-09). Find out more at https://hpo.jax.org/. Human Phenotype Ontology Consortium. Disease mappings and selected findings adapted from Mondo 2026-12-01 (https://mondo.monarchinitiative.org/). Includes Orphanet data via HPO (https://www.orphadata.com/). Mondo and Orphadata Science use https://creativecommons.org/licenses/by/4.0/. Additional evidence uses Disease Ontology 2026-12-22 (CC0) and AI-curated DisMech v0.1.51 (BSD-3-Clause, https://rahul2999.github.io/openhealth/dismech-license.txt).'
const notice =
  'Reported features may include examination or laboratory findings and are not necessarily symptoms. Measurement links identify what an assay measures. They do not establish a clinical indication. These data have no clinical review and cannot diagnose or exclude a condition.'
const stanzas = (text: string) =>
  text
    .split(/\r?\n\r?\n/)
    .filter((s) => s.startsWith('[Term]\n') && !/^is_obsolete: true/m.test(s))

// Only one-to-one exact equivalences, with no propagation through either hierarchy.
export function crosswalk(
  text: string,
  valid: Set<string>,
  supplemental: Map<string, Term> = new Map(),
  eligible = new Map<string, string>(),
) {
  const disallowed = new Set<string>()
  const targets = new Map<string, string[]>()
  const counts = new Map<string, number>()
  for (const stanza of stanzas(text)) {
    const mondo = stanza.match(/^id: (MONDO:\d+)$/m)?.[1]
    if (!mondo) continue
    const ids = [
      ...new Set(
        Array.from(
          stanza.matchAll(
            /^property_value: skos:exactMatch ((?:DOID:|Orphanet:|https:\/\/omim.org\/entry\/)\d+)$/gm,
          ),
          (m) =>
            m[1]
              .replace('https://omim.org/entry/', 'OMIM:')
              .replace('Orphanet:', 'ORPHA:'),
        ),
      ),
    ]
    for (const id of ids) counts.set(id, (counts.get(id) ?? 0) + 1)
    if (
      !/^subset: (not_a_disease|metaclass|obsoletion_candidate|disease_grouping|omim_susceptibility|predisposition|ordo_group_of_disorders|speculative)\b/m.test(
        stanza,
      )
    )
      targets.set(mondo, ids)
    else for (const id of ids) disallowed.add(id)
    if (ids.some((id) => id.startsWith('DOID:')))
      for (const id of ids) disallowed.add(id)
  }
  const links = new Map<
    string,
    { id: string; mondo?: string; exactName?: string }
  >()
  for (const [mondo, ids] of targets) {
    const unique = (prefix: string) => {
      const found = ids.filter((v) => v.startsWith(prefix + ':'))
      if (found.length === 1 && counts.get(found[0]) === 1) return found[0]
    }
    const id = unique('DOID')
    if (!id || !valid.has(id)) continue
    eligible.set(mondo, id)
    for (const ns of ['OMIM', 'ORPHA']) {
      const key = unique(ns)
      if (key) links.set(key, { id, mondo })
    }
  }
  // Named exceptions are explicit DO cross-references for leaf terms absent from Mondo's DOID mappings.
  for (const [omim, term] of supplemental) {
    if (
      !valid.has(term.id) ||
      counts.has(term.id) ||
      disallowed.has(omim) ||
      (counts.get(omim) ?? 0) > 1 ||
      links.has(omim)
    )
      throw Error('Conflicting mapping for ' + term.id)
    links.set(omim, { id: term.id, exactName: term.name })
  }
  return links
}

export function supplementalLinks(
  terms: Term[],
  pairs: unknown,
  variants: unknown = {},
) {
  const names = z
    .record(z.string().regex(/^DOID:\d+$/), z.string().trim().min(1))
    .parse(variants)
  const normalize = (name: string) =>
    name.toLowerCase().replace(/[\s,'/.-]+/g, '')
  const selected = z
    .record(z.string().regex(/^DOID:\d+$/), z.string().regex(/^OMIM:\d+$/))
    .parse(pairs)
  for (const id of Object.keys(names))
    if (!Object.hasOwn(selected, id))
      throw Error('Orphan annotation name ' + id)
  const byId = new Map(terms.map((term) => [term.id, term]))
  const counts = new Map<string, number>()
  for (const term of terms)
    for (const id of term.omim ?? []) counts.set(id, (counts.get(id) ?? 0) + 1)
  const extra = new Map<string, Term>()
  for (const [id, key] of Object.entries(selected)) {
    const term = byId.get(id)
    if (
      !term ||
      term.children.length ||
      term.omim?.length !== 1 ||
      term.omim[0] !== key ||
      counts.get(key) !== 1
    )
      throw Error('Invalid Disease Ontology cross-reference ' + id)
    const name = names[id] ?? term.name
    if (
      ![term.name, ...term.aliases].some(
        (n) => normalize(n) === normalize(name),
      )
    )
      throw Error('Unverified annotation name ' + id)
    extra.set(key, { ...term, name })
  }
  return extra
}

export function annotations(
  text: string,
  links: ReturnType<typeof crosswalk>,
  labels: Map<string, string>,
  excluded = new Set<string>(),
  authorStatements = new Map<string, Term>(),
) {
  const rows = new Map<
    string,
    {
      mondo?: string
      crossReference?: string
      byFeature: Record<string, Study[]>
    }
  >()
  for (const [i, line] of text.split(/\r?\n/).entries()) {
    if (!line || line.startsWith('#') || line.startsWith('database_id\t'))
      continue
    const [
      disease,
      diseaseName,
      qualifier,
      hp,
      reference,
      evidence,
      onset,
      frequency,
      sex,
      modifier,
      aspect,
    ] = line.split('\t')
    const link = links.get(disease)
    if (!link || aspect !== 'P' || !labels.has(hp)) continue
    if (
      link.exactName &&
      link.exactName.toLowerCase() !== diseaseName.trim().toLowerCase()
    )
      throw Error('Mismatched disease name ' + link.id)
    const { id, mondo } = link
    if (
      qualifier === 'NOT' ||
      frequency === 'HP:0040285' ||
      /^0(?:\.0+)?(?:\/\d+|%)?$/.test(frequency)
    ) {
      excluded.add(id + '|' + hp)
      continue
    }
    if (qualifier || !['TAS', 'PCS'].includes(evidence)) continue
    // This exception only accepts traceable HPO author statements for the
    // same record independently identified by Mondo and Disease Ontology.
    const selected = authorStatements.get(disease)
    const statement =
      selected?.id === id &&
      mondo &&
      evidence === 'TAS' &&
      reference === disease &&
      /^OMIM:[1-9]\d*$/.test(disease) &&
      !/susceptib|predispos|somatic|risk allele/i.test(diseaseName) &&
      ![selected.name, ...selected.aliases, diseaseName].some(
        (name) => name.toLowerCase() === labels.get(hp)!.toLowerCase(),
      )
    if (
      !statement &&
      !reference.split(';').every((ref) => /^(PMID|ORPHA):[1-9]\d*$/.test(ref))
    )
      continue
    if (!rows.has(id))
      rows.set(id, {
        mondo,
        crossReference: link.exactName ? disease : undefined,
        byFeature: {},
      })
    const details = rows.get(id)!.byFeature
    ;(details[hp] ??= []).push({
      line: i + 1,
      disease,
      reference,
      evidence,
      onset,
      frequency,
      sex,
      modifier,
    })
  }
  for (const pair of excluded) {
    const [id, hp] = pair.split('|')
    const row = rows.get(id)
    if (row) delete row.byFeature[hp]
  }
  return rows
}

export async function clinical(
  directory: Ontology,
  library: LibraryData,
  root: string,
) {
  const hp = new Map<string, string>()
  const synonyms = new Map<string, Set<string>>()
  for (const s of stanzas(await release('vocabulary'))) {
    const id = s.match(/^id: (HP:\d+)$/m)?.[1],
      name = s.match(/^name: (.+)$/m)?.[1]
    if (id && name) {
      hp.set(id, name)
      synonyms.set(
        id,
        new Set([
          name.toLowerCase(),
          ...Array.from(s.matchAll(/^synonym: "([^"]+)" EXACT /gm), (m) =>
            m[1].toLowerCase(),
          ),
        ]),
      )
    }
  }
  const terms = directory.terms.filter((t) => t.id !== 'DOID:4')
  const extra = supplementalLinks(
    terms,
    parse(readFileSync('data/clinical/cross-references.yaml', 'utf8')),
    parse(readFileSync('data/clinical/annotation-names.yaml', 'utf8')),
  )
  const eligible = new Map<string, string>()
  const excluded = new Set<string>()
  const mondoSource = await release('mappings')
  const links = crosswalk(
    mondoSource,
    new Set(terms.map((t) => t.id)),
    extra,
    eligible,
  )
  const selected = supplementalLinks(
    terms,
    parse(readFileSync('data/clinical/author-statements.yaml', 'utf8')),
  )
  for (const [mim, term] of selected) {
    const link = links.get(mim)
    if (!link?.mondo || link.id !== term.id)
      throw Error('Mondo mismatch for ' + mim)
  }
  const rows = annotations(
    await release('annotations'),
    links,
    hp,
    excluded,
    selected,
  )
  const originCounts = additional(
    terms,
    rows,
    eligible,
    hp,
    excluded,
    synonyms,
    mondoSource,
  )
  if (originCounts.withAuthorStatements !== selected.size)
    throw Error('Missing selected HPO statement')
  for (const term of extra.values())
    if (!Object.keys(rows.get(term.id)?.byFeature ?? {}).length)
      throw Error('Missing clinical evidence ' + term.id)
  const mappings = z.record(
    z.string(),
    z.array(z.string().regex(/^HP:\d{7}$/)).min(1),
  )
  const read = (name: string) =>
    mappings.parse(
      parse(readFileSync('data/clinical/' + name + '.yaml', 'utf8')),
    )
  const assays: Record<string, string> = {}
  for (const [test, keys] of Object.entries(read('measurements'))) {
    if (!library.tests.some((t) => t.id === test))
      throw Error('Unknown test ' + test)
    for (const key of keys) {
      if (!hp.has(key) || assays[key])
        throw Error('Invalid or repeated lab mapping ' + key)
      assays[key] = test
    }
  }
  const symptomMap: Record<string, string> = {}
  for (const [symptom, keys] of Object.entries(read('symptoms'))) {
    if (!library.symptoms.some((s) => s.id === symptom))
      throw Error('Unknown symptom ' + symptom)
    for (const key of keys) {
      if (!hp.has(key) || symptomMap[key])
        throw Error('Invalid symptom mapping ' + key)
      symptomMap[key] = symptom
    }
  }
  const index: ClinicalIndex = {
    attribution,
    notice,
    sources: {
      ...sources,
      definitions: directory.upstream,
      dismech:
        'https://github.com/monarch-initiative/dismech/releases/tag/v0.1.51',
      dismechLicense:
        'https://rahul2999.github.io/openhealth/dismech-license.txt',
    },
    labels: {},
    symptomMap,
    assays,
    records: {},
    counts: {},
  }
  const shards = new Map<string, StudyFile>()
  const entries = new Map(library.diseases.map((d) => [d.id, d]))
  const used = new Set<string>()
  for (const term of terms) {
    const profile = term.profile ? entries.get(term.profile) : undefined
    const row = rows.get(term.id)
    const findings = Object.keys(row?.byFeature ?? {}).sort()
    for (const id of findings) {
      index.labels[id] = hp.get(id)!
      if (assays[id]) used.add(assays[id])
    }
    const measurements = [
      ...new Set(findings.map((h) => assays[h]).filter(Boolean)),
    ]
    index.records[term.id] = {
      profile: term.profile,
      mondo: findings.length ? row?.mondo : undefined,
      crossReference: row?.crossReference,
      symptoms: profile?.symptoms ?? [],
      tests: profile?.tests ?? [],
      findings,
      measurements,
    }
    if (!row || !findings.length) continue
    const key = evidencePath(term.id)
    if (!shards.has(key)) shards.set(key, { attribution, records: {} })
    shards.get(key)!.records[term.id] = row.byFeature
  }
  for (const t of library.tests)
    if (!t.diseases.length && !used.has(t.id) && !t.biomarkers.length)
      throw Error('Unlinked test ' + t.id)
  const all = Object.values(index.records)
  const withFindings = all.filter((r) => r.findings.length || r.symptoms.length)
  const symptomLinks = all.filter(
    (r) => r.symptoms.length || r.findings.some((h) => symptomMap[h]),
  )
  const lab = all.filter((r) => r.tests.length || r.measurements.length)
  index.counts = {
    terms: all.length,
    withFindings: withFindings.length,
    withCrossReference: extra.size,
    ...originCounts,
    withReportedFeatures: all.filter((r) => r.findings.length).length,
    withSymptomLinks: symptomLinks.length,
    withSymptomAndLab: symptomLinks.filter(
      (r) => r.tests.length || r.measurements.length,
    ).length,
    withDirectTests: all.filter((r) => r.tests.length).length,
    withMeasurements: all.filter((r) => r.measurements.length).length,
    withAnyLabLink: lab.length,
    withoutFindings: all.length - withFindings.length,
    withoutLabLinks: all.length - lab.length,
    associations: all.reduce((n, r) => n + r.findings.length, 0),
  }
  mkdirSync(root + 'clinical/evidence', { recursive: true })
  for (const [key, shard] of shards)
    writeFileSync(root + key + '.json', JSON.stringify(shard))
  writeFileSync(root + 'clinical/index.json', JSON.stringify(index))
  console.log(index.counts)
  return {
    records: index.records,
    path: 'clinical/index.json',
    counts: index.counts,
    attribution,
    notice,
  }
}
