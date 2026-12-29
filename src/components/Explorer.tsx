import { useClinical, AdditionalMatches, Attribution } from './Clinical'
import { useDirectory } from './Directory'
import { useRef, useState } from 'react'
import {
  Activity,
  ChevronRight,
  Search,
  TestTubeDiagonal,
  X,
} from 'lucide-react'
import { type Catalog, href, sharedConditions } from '../lib/library'
import { Button } from './ui/button'
import { Icon } from './Icon'

export function Explorer({
  library,
  selected,
  select,
}: {
  library: Catalog
  selected: string[]
  select: (ids: string[]) => void
}) {
  const [filter, setFilter] = useState('')
  const input = useRef<HTMLInputElement>(null)
  const options = library.search(filter, 'symptoms')
  const matches = sharedConditions(library.data.diseases, selected)
  const count = selected.length
  const { data: index, error: clinicalError } = useClinical()
  const needle = filter.trim().toLowerCase()
  const nameOf = (id: string) =>
    id.startsWith('HP:') ? (index?.labels[id] ?? id) : library.get(id).name
  const featureOptions =
    index && needle.length > 1
      ? Object.entries(index.labels)
          .filter(
            ([id, name]) =>
              id.toLowerCase() === needle ||
              name.toLowerCase().includes(needle),
          )
          .sort(([, a], [, b]) => a.length - b.length || a.localeCompare(b))
          .slice(0, 30)
      : []
  const hasFeature = selected.some((id) => id.startsWith('HP:'))
  const { value: directory, error: directoryError } = useDirectory(count > 0)
  const remove = (id: string) =>
    select(selected.filter((value) => value !== id))
  function resetFilter() {
    setFilter('')
    input.current?.focus({ preventScroll: true })
  }
  return (
    <section id="explorer">
      <div className="hero">
        <svg className="overlap" viewBox="0 0 360 210" aria-hidden="true">
          <g stroke="#88ebcb" fill="#70ebc7" fillOpacity=".14">
            <circle cx="134" cy="88" r="78" />
            <circle cx="226" cy="88" r="78" />
            <circle cx="180" cy="164" r="78" />
          </g>
          <path
            d="M120 110h40l8-12 11 29 10-40 9 23h42"
            fill="none"
            stroke="#cdfff1"
            strokeWidth="3"
            strokeLinejoin="round"
          />
          <g fill="#cdfff1">
            <circle cx="120" cy="110" r="4" />
            <circle cx="240" cy="110" r="4" />
          </g>
        </svg>
        <h1>Symptom explorer</h1>
        <p>
          Choose symptoms or reported clinical features to find conditions that
          list them all.
        </p>
      </div>
      <p className="scope-note">
        Compare {library.data.diseases.length} profiles plus sourced directory
        findings where symptom mappings exist. This tool cannot assess urgency.
        For a suspected medical emergency, call your local emergency number.{' '}
        <a
          href="https://medlineplus.gov/ency/article/001927.htm"
          target="_blank"
          rel="noopener noreferrer"
        >
          Emergency signs ↗
        </a>
      </p>
      <div className="comparison">
        <section className="picker panel" aria-labelledby="pick-title">
          <div className="title">
            <h2 id="pick-title">Symptoms</h2>
            <span className="badge" id="chosen-count">
              {count} selected
            </span>
          </div>
          <label className="search">
            <Search size={19} />
            <input
              id="filter"
              type="search"
              aria-label="Filter symptoms"
              placeholder="Search symptoms or HPO features…"
              autoComplete="off"
              ref={input}
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
            />
          </label>
          <p className="feature-hint">
            Type to include HPO signs and laboratory findings. Select an HPO
            term for an exact feature match.
          </p>
          <div id="options">
            {options.map((item) => (
              <label key={item.id}>
                <input
                  type="checkbox"
                  value={item.id}
                  checked={selected.includes(item.id)}
                  onChange={(event) => {
                    if (event.target.checked) select([...selected, item.id])
                    else remove(item.id)
                    if (filter) resetFilter()
                  }}
                />
                {item.name}
              </label>
            ))}
            {featureOptions.length > 0 && (
              <>
                <small>Reported features · HPO</small>
                {featureOptions.map(([id, name]) => (
                  <label key={id}>
                    <input
                      type="checkbox"
                      value={id}
                      checked={selected.includes(id)}
                      onChange={(e) => {
                        if (e.target.checked) select([...selected, id])
                        else remove(id)
                        resetFilter()
                      }}
                    />
                    <span>
                      {name} <small>{id}</small>
                    </span>
                  </label>
                ))}
              </>
            )}
          </div>
          {!options.length && !featureOptions.length && (
            <p id="no-options">No matching options. Try another term.</p>
          )}
          {featureOptions.length > 0 && <Attribution />}
        </section>
        <section className="results" aria-labelledby="results-title">
          <div className="title">
            <h2 id="results-title" aria-live="polite">
              {!count
                ? 'Shared conditions'
                : hasFeature
                  ? 'Shared findings'
                  : matches.length +
                    (count > 1 ? ' shared' : ' linked') +
                    (matches.length === 1 ? ' profile' : ' profiles')}
            </h2>
            {!!count && (
              <Button
                variant="link"
                id="reset"
                onClick={() => {
                  select([])
                  resetFilter()
                }}
              >
                Clear all
              </Button>
            )}
          </div>
          <div id="chips">
            {selected.map((id) => (
              <Button
                key={id}
                variant="ghost"
                size="sm"
                aria-label={'Remove ' + nameOf(id)}
                onClick={() => {
                  remove(id)
                  resetFilter()
                }}
              >
                {nameOf(id)}
                <X />
              </Button>
            ))}
          </div>
          {!count ? (
            <>
              <p id="scope">
                Choose one symptom to start. Add another to narrow the list.
              </p>
              <div className="panel blank">
                <Activity size={46} />
                <h3>Try a combination</h3>
                <p>
                  See which records list both fatigue and increased appetite.
                </p>
                <Button
                  id="example"
                  size="lg"
                  onClick={() => {
                    select(['fatigue', 'increased-appetite'])
                    resetFilter()
                  }}
                >
                  Try this example →
                </Button>
              </div>
            </>
          ) : hasFeature ? (
            <p id="scope">
              Only directory records include HPO features. A match does not
              establish a diagnosis or indicate a test.
            </p>
          ) : !matches.length ? (
            <p id="scope">
              No authored profile lists all selections. This cannot rule out any
              condition.
            </p>
          ) : (
            <>
              <p id="scope">
                {count === 1
                  ? 'Each record lists this symptom.'
                  : 'Each record lists every selected symptom.'}{' '}
                Results are alphabetical. The tests are for reference only.
              </p>
              {matches.length === 2 && (
                <a
                  className="detail-link"
                  href={'#graph/compare/' + matches.map((d) => d.id).join('/')}
                >
                  Compare these conditions in the graph →
                </a>
              )}
              <div id="matches">
                {matches.map((condition) => {
                  const record = library.get(condition.id)
                  return (
                    <section key={condition.id} className="panel match">
                      <h3>
                        <a href={href(record)}>
                          <Icon item={record} />
                          {record.name}
                          <ChevronRight size={20} />
                        </a>
                      </h3>
                      <p>
                        {condition.tests.length
                          ? 'Related blood tests'
                          : 'No blood test links recorded.'}
                      </p>
                      <div className="links">
                        {condition.tests.map((id) => {
                          const item = library.get(id)
                          const short = item.aliases.find(
                            (a) => /^[A-Z0-9]{2,6}$/.test(a) || a === 'HbA1c',
                          )
                          return (
                            <a key={id} href={href(item)}>
                              <TestTubeDiagonal size={17} />
                              {item.name}
                              {short ? ' (' + short + ')' : ''}
                              <ChevronRight size={14} />
                            </a>
                          )
                        })}
                      </div>
                    </section>
                  )
                })}
              </div>
            </>
          )}
          {count > 0 &&
            (clinicalError || directoryError ? (
              <p role="alert">
                Additional directory results unavailable. Please reload.
              </p>
            ) : index && directory ? (
              <AdditionalMatches
                key={selected.join(',')}
                library={library}
                terms={directory.data.terms}
                selected={selected}
                index={index}
              />
            ) : (
              <p role="status">Checking reported features…</p>
            ))}
        </section>
      </div>
    </section>
  )
}
