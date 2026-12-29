import { useEffect, useMemo, useState } from 'react'
import { Clinical, Coverage, useClinical } from './Clinical'
import type { ClinicalIndex } from '../lib/clinical'
import { Search, ChevronRight } from 'lucide-react'
import type { Ontology, Term } from '../lib/ontology'
import { type Catalog, href, path } from '../lib/library'

function prepare(data: Ontology) {
  const map = new Map(data.terms.map((term) => [term.id, term]))
  const index = data.terms
    .filter((t) => t.id !== 'DOID:4')
    .map((t) => ({
      t,
      text: [t.name, t.id, ...t.aliases].join(' ').toLowerCase(),
    }))
  const find = (query: string) => {
    const q = query.trim().toLowerCase()
    return index
      .filter((i) => i.text.includes(q))
      .map((i) => i.t)
      .sort(
        (a, b) =>
          Number(b.name.toLowerCase() === q || b.id.toLowerCase() === q) -
          Number(a.name.toLowerCase() === q || a.id.toLowerCase() === q),
      )
  }
  return { data, map, find }
}
export type DirectoryData = ReturnType<typeof prepare>
let request: Promise<DirectoryData> | undefined
export function useDirectory(needed = true) {
  const [value, setValue] = useState<DirectoryData>()
  const [error, setError] = useState(false)
  useEffect(() => {
    if (!needed) return
    let active = true
    request ??= fetch(path('ontology'))
      .then((r) => {
        if (!r.ok) throw Error('Directory unavailable')
        return r.json()
      })
      .then(prepare)
    request
      .then((result) => {
        if (active) setValue(result)
      })
      .catch(() => {
        request = undefined
        if (active) setError(true)
      })
    return () => {
      active = false
    }
  }, [needed])
  return { value, error }
}

export function TermRecord({
  back,
  term,
  library,
  directory,
  index,
}: {
  term: Term
  library: Catalog
  back?: string
  directory: DirectoryData
  index?: ClinicalIndex
}) {
  const { map, data } = directory
  return (
    <article className="term" tabIndex={-1}>
      {back && (
        <a id="back" href={back}>
          ← Back to list
        </a>
      )}
      <span className="badge">{term.id} · Unreviewed</span>
      <h2>{term.name}</h2>
      {term.aliases.length > 0 && <small>{term.aliases.join(' · ')}</small>}
      <p>
        {term.definition?.replaceAll('_', ' ') ||
          'This term has no definition in the imported release.'}
      </p>
      <div className="links jump">
        {term.profile && (
          <a href={href(library.get(term.profile))}>Open condition profile →</a>
        )}
        {term.id !== 'DOID:4' && (
          <a href={'#graph/links/' + term.id}>Clinical graph →</a>
        )}
        <a href={'#graph/' + term.id}>View hierarchy in graph →</a>
      </div>
      {term.id !== 'DOID:4' && index && (
        <Clinical library={library} term={term} index={index} />
      )}
      {(['parents', 'children'] as const).map(
        (key) =>
          term[key].length > 0 && (
            <div key={key} className="block">
              <h3>
                {key === 'parents' ? 'Broader' : 'Narrower'} terms (
                {term[key].length})
              </h3>
              <div className="links scroll-links">
                {term[key].map((id) => (
                  <a key={id} href={'#directory/' + id}>
                    {map.get(id)?.name}
                  </a>
                ))}
              </div>
            </div>
          ),
      )}
      <div className="block">
        <h3>Source</h3>
        <div className="links">
          <a href={term.source} target="_blank" rel="noopener noreferrer">
            Disease Ontology · {term.id} ↗
          </a>
          <a href={data.upstream}>Release {data.release} ↗</a>
          <a href={data.license}>CC0 1.0 ↗</a>
        </div>
        {term.citations.length > 0 && (
          <details>
            <summary>
              Definition references from the source ({term.citations.length})
            </summary>
            {term.citations.map((s, i) => (
              <div key={i}>
                {/^https?:\/\//.test(s) ? (
                  <a href={s} rel="noopener noreferrer" target="_blank">
                    {s}
                  </a>
                ) : (
                  s
                )}
              </div>
            ))}
          </details>
        )}
      </div>
    </article>
  )
}
export function Directory({ library, id }: { library: Catalog; id?: string }) {
  const { value, error } = useDirectory()
  const [query, setQuery] = useState('')
  const [limit, setLimit] = useState(40)
  const { data: index, error: clinicalError } = useClinical()
  const [mode, filter] = useState('all')
  const [feature, setFeature] = useState('')
  const featureIds = useMemo(() => {
    const needle = feature.trim().toLowerCase()
    if (!needle || !index) return null
    const entries = Object.entries(index.labels)
    const exact = entries.filter(
      ([id, label]) =>
        label.toLowerCase() === needle || id.toLowerCase() === needle,
    )
    return new Set(
      (exact.length
        ? exact
        : entries.filter(([, label]) => label.toLowerCase().includes(needle))
      ).map(([id]) => id),
    )
  }, [index, feature])
  const results = useMemo(
    () =>
      (value?.find(query) ?? []).filter((t) => {
        const r = index?.records[t.id]
        if (!r) return true
        if (featureIds && !r.findings.some((h) => featureIds.has(h)))
          return false
        switch (mode) {
          case 'findings':
            return r.findings.length || r.symptoms.length
          case 'tests':
            return r.tests.length
          case 'labs':
            return r.measurements.length
          case 'both':
            return (
              (r.tests.length || r.measurements.length) &&
              (r.symptoms.length ||
                r.findings.some((h) => index?.symptomMap[h]))
            )
          case 'no-labs':
            return !r.tests.length && !r.measurements.length
          case 'gaps':
            return !r.findings.length && !r.symptoms.length
          default:
            return true
        }
      }),
    [value, query, mode, index, featureIds],
  )
  function reset() {
    setLimit(40)
    if (id) {
      history.replaceState(null, '', '#directory')
      window.dispatchEvent(new Event('hashchange'))
    }
  }
  const entry = id ? value?.map.get(id) : results[0]
  useEffect(() => {
    if (id && entry && matchMedia('(max-width:840px)').matches)
      document.querySelector('.term')?.scrollIntoView()
  }, [id, entry])
  return (
    <section id="directory">
      <div className="hero compact">
        <h1>Disease directory</h1>
        <p>
          {value
            ? value.data.count.toLocaleString('en-US') +
              ' terms, including broad categories and subtypes. '
            : ''}
          See reported features and check the sources behind blood test links.
        </p>
        <label className="search">
          <Search />
          <input
            type="search"
            placeholder="Find a disease, synonym or DOID…"
            aria-label="Find disease term"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value)
              reset()
            }}
          />
        </label>
      </div>
      {index ? (
        <Coverage index={index} />
      ) : (
        <p role="status">
          {clinicalError
            ? 'Clinical index unavailable. Reload to retry.'
            : 'Loading clinical coverage…'}
        </p>
      )}
      {!value ? (
        <p role="status">
          {error
            ? 'Could not load this release. Reload the page to retry.'
            : 'Loading the disease directory…'}
        </p>
      ) : (
        <div className="comparison">
          <section className="panel">
            <div className="title">
              <h3>{results.length.toLocaleString('en-US')} terms</h3>
              {id && <a href="#directory">Back to results</a>}
            </div>
            {index && (
              <div className="clinical-filters">
                <label>
                  Coverage
                  <select
                    value={mode}
                    onChange={(e) => {
                      filter(e.target.value)
                      reset()
                    }}
                  >
                    <option value="all">All directory terms</option>
                    <option value="findings">Symptoms or findings</option>
                    <option value="tests">Disease-specific tests</option>
                    <option value="labs">Lab measurement links</option>
                    <option value="both">Symptom and lab links</option>
                    <option value="no-labs">Missing blood test links</option>
                    <option value="gaps">Missing clinical findings</option>
                  </select>
                </label>
                <label>
                  Reported HPO feature
                  <input
                    type="search"
                    placeholder="e.g. Seizure or HP:0001250"
                    value={feature}
                    onChange={(e) => {
                      setFeature(e.target.value)
                      reset()
                    }}
                  />
                </label>
                {(mode !== 'all' || feature || query) && (
                  <button
                    className="more-evidence"
                    onClick={() => {
                      filter('all')
                      setFeature('')
                      setQuery('')
                      reset()
                    }}
                  >
                    Clear filters
                  </button>
                )}
              </div>
            )}
            <div className="term-list">
              {results.slice(0, limit).map((t) => (
                <a
                  key={t.id}
                  href={'#directory/' + t.id}
                  aria-current={t === entry}
                >
                  <div>
                    {t.name}
                    <small>
                      {t.id}
                      {t.profile
                        ? ' · Linked profile'
                        : index?.records[t.id]?.findings.length
                          ? ' · ' +
                            index.records[t.id].findings.length +
                            ' findings'
                          : ''}
                    </small>
                  </div>
                  <ChevronRight size={16} />
                </a>
              ))}
              {results.length > limit && (
                <button onClick={() => setLimit(limit + 40)}>Show more</button>
              )}
            </div>
          </section>
          {entry ? (
            <TermRecord
              key={entry.id}
              library={library}
              term={entry}
              directory={value}
              index={index}
            />
          ) : (
            <p>No term found. Try another name or identifier.</p>
          )}
        </div>
      )}
    </section>
  )
}
