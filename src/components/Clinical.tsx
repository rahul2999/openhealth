import { useEffect, useMemo, useState } from 'react'
import { BookOpen, ChevronDown, Search } from 'lucide-react'
import {
  type ClinicalIndex,
  matchAll,
  type StudyFile,
  citation,
  evidencePath,
} from '../lib/clinical'
import { type Catalog, href, path } from '../lib/library'
import type { Term } from '../lib/ontology'

let indexPromise: Promise<ClinicalIndex> | undefined
async function read<T>(slug: string): Promise<T> {
  const response = await fetch(path(slug))
  if (!response.ok) throw Error('Clinical data unavailable')
  return response.json()
}
export function useClinical(enabled = true) {
  const [data, setData] = useState<ClinicalIndex>()
  const [error, setError] = useState(false)
  useEffect(() => {
    if (!enabled) return
    setError(false)
    let active = true
    indexPromise ??= read<ClinicalIndex>('clinical/index')
    indexPromise
      .then((index) => {
        if (active) setData(index)
      })
      .catch(() => {
        indexPromise = undefined
        if (active) setError(true)
      })
    return () => {
      active = false
    }
  }, [enabled])
  return { data, error }
}

export function Attribution() {
  return (
    <p className="credit">
      This service uses the{' '}
      <a href="https://hpo.jax.org/" target="_blank" rel="noreferrer">
        Human Phenotype Ontology
      </a>{' '}
      (2026-12-09), Human Phenotype Ontology Consortium. Disease mappings and
      selected findings adapted from{' '}
      <a
        href="https://mondo.monarchinitiative.org/"
        target="_blank"
        rel="noreferrer"
      >
        Mondo
      </a>{' '}
      (2026-12-01). Includes <a href="https://www.orphadata.com/">Orphanet</a>{' '}
      data via HPO. Additional findings use Disease Ontology and{' '}
      <a href="https://github.com/monarch-initiative/dismech/releases/tag/v0.1.51">
        AI-curated DisMech v0.1.51
      </a>{' '}
      (<a href="./dismech-license.txt">license</a>).{' '}
      <a href="https://github.com/rahul2999/openhealth/blob/main/docs/EVIDENCE.md">
        Methods, attribution and limits ↗
      </a>
    </p>
  )
}
const evidenceTypes: Record<string, string> = {
  MONDO_DEFINITION: 'Mondo definition · unreviewed',
  MONDO_FEATURE: 'Mondo feature relationship · unreviewed',
  DO: 'Disease Ontology symptom statement',
  DO_DEFINITION: 'Disease Ontology definition · unreviewed',
  DISMECH: 'DisMech · AI-curated, unreviewed',
  PCS: 'Published clinical study',
  TAS: 'Traceable author statement',
}
const frequencyLabels: Record<string, string> = {
  'HP:0040280': 'Obligate',
  'HP:0040281': 'Very frequent',
  'HP:0040282': 'Frequent',
  'HP:0040283': 'Occasional',
  'HP:0040284': 'Very rare',
}
export function Evidence({
  expanded = false,
  term,
  hp,
  index,
  file,
}: {
  term: Term
  hp: string
  index: ClinicalIndex
  expanded?: boolean
  file?: StudyFile
}) {
  const studies = file?.records[term.id]?.[hp]
  const [open, setOpen] = useState(expanded)
  return (
    <details
      open={open}
      onToggle={(e) => setOpen(e.currentTarget.open)}
      className="evidence-row"
    >
      <summary>
        <span>{index.labels[hp]}</span>
        <span>
          <BookOpen size={14} />
          {studies?.length ?? '…'}
          <ChevronDown size={15} />
        </span>
      </summary>
      {open && (
        <div className="proof">
          <a
            href={'https://monarchinitiative.org/' + hp}
            target="_blank"
            rel="noreferrer"
          >
            {hp} ↗
          </a>
          {studies?.map((study) => (
            <div key={study.evidence + study.reference + study.line}>
              <strong>
                {study.reference.startsWith('OMIM:')
                  ? 'HPO author statement citing OMIM · unreviewed'
                  : evidenceTypes[study.evidence]}
              </strong>{' '}
              {!study.evidence.startsWith('MONDO_') && '· ' + study.disease}
              <div>
                {study.reference.split(';').map((ref) => (
                  <a
                    key={ref}
                    href={citation(ref)}
                    target="_blank"
                    rel="noreferrer"
                  >
                    {ref} ↗{' '}
                  </a>
                ))}
              </div>
              <small>
                {[
                  study.frequency &&
                    'Source frequency ' +
                      (frequencyLabels[study.frequency] ?? study.frequency),
                  study.onset && 'Onset ' + study.onset,
                  study.sex,
                  study.modifier,
                  study.phrase && 'Source wording “' + study.phrase + '”',
                  study.evidence.startsWith('MONDO_')
                    ? 'Mondo release line ' + study.line
                    : study.file
                      ? 'DisMech phenotype ' + study.line
                      : !study.phrase && 'HPOA line ' + study.line,
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </small>
              {study.file && (
                <a
                  href={
                    'https://github.com/monarch-initiative/dismech/blob/v0.1.51/kb/disorders/' +
                    encodeURIComponent(study.file)
                  }
                  target="_blank"
                  rel="noreferrer"
                >
                  DisMech record ↗
                </a>
              )}
            </div>
          ))}
        </div>
      )}
    </details>
  )
}

export function useEvidence(id?: string) {
  const [file, setFile] = useState<StudyFile>()
  const [failed, fail] = useState(false)
  useEffect(() => {
    if (!id) return
    let active = true
    read<StudyFile>(evidencePath(id))
      .then((value) => {
        if (active) setFile(value)
      })
      .catch(() => {
        if (active) fail(true)
      })
    return () => {
      active = false
    }
  }, [id])
  return { file, failed }
}
function TermExport({
  term,
  index,
  file,
  library,
}: {
  term: Term
  index: ClinicalIndex
  file?: StudyFile
  library: Catalog
}) {
  const [status, report] = useState('')
  const record = index.records[term.id]
  const json = () =>
    JSON.stringify(
      {
        notice: index.notice,
        attribution: index.attribution,
        sources: index.sources,
        term,
        review_status: 'unreviewed',
        ...record,
        authoredProfile: record.profile
          ? library.get(record.profile)
          : undefined,
        findings: record.findings.map((h) => ({
          id: h,
          name: index.labels[h],
          measurement: index.assays[h],
          reports: file?.records[term.id]?.[h],
        })),
        related: [
          ...new Set([
            ...record.symptoms,
            ...record.tests,
            ...record.measurements,
          ]),
        ].map(library.get),
      },
      null,
      2,
    )
  async function copy() {
    try {
      await navigator.clipboard.writeText(json())
      report('Copied!')
    } catch {
      report('Copy unavailable. Download the JSON instead.')
    }
  }
  function download() {
    const url = URL.createObjectURL(
      new Blob([json()], { type: 'application/json' }),
    )
    const el = document.createElement('a')
    el.href = url
    el.download = 'openhealth-' + term.id.replace(':', '-') + '.json'
    el.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }
  return (
    <div className="term-actions">
      <button onClick={copy}>Copy AI context</button>
      <button onClick={download}>Download JSON ↓</button>
      <small role="status">{status}</small>
    </div>
  )
}

export function Clinical({
  index,
  term,
  library,
}: {
  index: ClinicalIndex
  term: Term
  library: Catalog
}) {
  const record = index.records[term.id]
  const [query, search] = useState('')
  const [showAll, expand] = useState(false)
  const { file, failed } = useEvidence(
    record?.findings.length ? term.id : undefined,
  )
  if (!record) return null
  const { findings, symptoms, tests, measurements, profile } = record
  const found = findings
    .filter((h) =>
      (index.labels[h] + ' ' + h)
        .toLowerCase()
        .includes(query.toLowerCase().trim()),
    )
    .sort((a, b) => index.labels[a].localeCompare(index.labels[b]))
  const link = (id: string) => (
    <a key={id} href={href(library.get(id))}>
      {library.get(id).name} →
    </a>
  )
  const proof = (hp: string) => (
    <Evidence key={hp} term={term} index={index} hp={hp} file={file} />
  )
  return (
    <section className="clinical block">
      <h3>Symptoms and clinical findings</h3>
      {!!symptoms.length && (
        <>
          <div className="links">{symptoms.map(link)}</div>
          <details className="profile-refs">
            <summary>Profile sources</summary>
            {library.get(profile!).sources.map((s) => (
              <a key={s.url} href={s.url} rel="noreferrer" target="_blank">
                {s.title} ↗
              </a>
            ))}
          </details>
        </>
      )}
      {!findings.length && !symptoms.length && (
        <p>
          No sourced clinical findings are linked for this term yet. This gap
          cannot rule out a condition.
        </p>
      )}
      {!!findings.length && (
        <>
          <p>
            {findings.length} reported features using HPO terms may include
            signs, symptoms and lab findings. Expand a feature for its evidence.
          </p>
          {failed && (
            <p role="alert">
              Could not load the evidence file. Refresh to retry.
            </p>
          )}
          {findings.length > 6 && (
            <label className="search">
              <Search size={17} />
              <input
                type="search"
                value={query}
                aria-label="Filter reported features"
                placeholder="Filter reported features…"
                onChange={(e) => {
                  search(e.target.value)
                  expand(false)
                }}
              />
            </label>
          )}
          <div className="evidence-list">
            {found.slice(0, showAll ? undefined : 6).map(proof)}
            {!found.length && <p>No feature matches this search.</p>}
          </div>
          {found.length > 6 && (
            <button className="more-evidence" onClick={() => expand(!showAll)}>
              {showAll
                ? 'Show fewer'
                : 'Show all ' + found.length + ' features'}
            </button>
          )}
        </>
      )}
      <div className="block">
        <h3>Blood tests</h3>
        {tests.length > 0 ? (
          <>
            <small>
              Linked in the condition profile · See profile sources above
            </small>
            <div className="links">{tests.map(link)}</div>
          </>
        ) : (
          <p>No disease-specific blood test link is documented here.</p>
        )}
        {measurements.length > 0 && (
          <>
            <h4>Tests that measure a reported finding</h4>
            <p>
              A measurement link does not establish that a test is indicated for
              this disease. Expand each finding for its source.
            </p>
            {measurements.map((test) => (
              <div className="measurement" key={test}>
                <div className="title">
                  {link(test)}
                  <a
                    href={library.get(test).sources[0].url}
                    target="_blank"
                    rel="noreferrer"
                  >
                    Test source ↗
                  </a>
                </div>
                {findings.filter((h) => index.assays[h] === test).map(proof)}
              </div>
            ))}
          </>
        )}
      </div>
      {!!findings.length && (
        <>
          <a
            className="mapping"
            href={
              record.mondo
                ? 'https://monarchinitiative.org/' + record.mondo
                : term.source
            }
            target="_blank"
            rel="noreferrer"
          >
            {record.mondo
              ? 'Mondo mapping · ' + record.mondo
              : record.crossReference
                ? 'Disease Ontology cross-reference · ' + record.crossReference
                : 'Disease Ontology · ' + term.id}{' '}
            ↗
          </a>
          <Attribution />
        </>
      )}
      {(!findings.length || file?.records[term.id]) && (
        <TermExport term={term} index={index} file={file} library={library} />
      )}
    </section>
  )
}

export function Coverage({ index }: { index: ClinicalIndex }) {
  const counts = index.counts
  return (
    <div className="coverage">
      {[
        ['withFindings', 'Terms with findings'],
        ['withDirectTests', 'Terms with profile tests'],
        ['withMeasurements', 'Terms with lab measurements'],
      ].map(([k, name]) => (
        <div key={k}>
          <b>{counts[k].toLocaleString('en-US')}</b>
          <span>{name}</span>
        </div>
      ))}
    </div>
  )
}

export function AdditionalMatches({
  selected,
  library,
  terms,
  index,
}: {
  selected: string[]
  library: Catalog
  terms: Term[]
  index: ClinicalIndex
}) {
  const [limit, more] = useState(8)
  const hits = useMemo(
    () =>
      terms.filter((t) => {
        const record = index.records[t.id]
        return (
          record &&
          matchAll(record, selected, index) &&
          !selected.every((id) => record.symptoms.includes(id))
        )
      }),
    [terms, index, selected],
  )
  if (!hits.length)
    return (
      <p>
        No additional directory matches. Missing data cannot rule out a
        condition.
      </p>
    )
  return (
    <section className="panel additional">
      <h3>
        {hits.length.toLocaleString('en-US')} directory{' '}
        {hits.length === 1 ? 'match' : 'matches'}
      </h3>
      <p>
        These records match all selections using reported HPO features and any
        linked profile. Links may come from different reports. Open a term to
        check the sources.
      </p>
      {hits.slice(0, limit).map((t) => {
        const record = index.records[t.id]
        return (
          <div key={t.id} className="extra-hit">
            <a href={'#directory/' + t.id}>{t.name} ↗</a>
            {record.tests.length > 0 && (
              <small>
                Profile tests ·{' '}
                {record.tests.map((id) => library.get(id).name).join(', ')}
              </small>
            )}
            {record.measurements.length > 0 && (
              <small>
                Related measurements only ·{' '}
                {record.measurements
                  .map((id) => library.get(id).name)
                  .join(', ')}
              </small>
            )}
          </div>
        )
      })}
      {hits.length > limit && (
        <button className="more-evidence" onClick={() => more(limit + 12)}>
          Show more
        </button>
      )}
      <Attribution />
    </section>
  )
}
