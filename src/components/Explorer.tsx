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
          Choose symptoms to see which conditions list them all and explore the
          blood tests linked to each condition.
        </p>
      </div>
      <p className="scope-note">
        Only {library.data.diseases.length} linked profiles are compared. This
        tool cannot assess urgency. For a suspected medical emergency, call your
        local emergency number.{' '}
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
              placeholder="Find a symptom…"
              autoComplete="off"
              ref={input}
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
            />
          </label>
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
          </div>
          {!options.length && (
            <p id="no-options">No symptoms found. Try another term.</p>
          )}
        </section>
        <section className="results" aria-labelledby="results-title">
          <div className="title">
            <h2 id="results-title" aria-live="polite">
              {!count
                ? 'Shared conditions'
                : matches.length +
                  (count > 1 ? ' shared' : ' linked') +
                  (matches.length === 1 ? ' condition' : ' conditions')}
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
                aria-label={'Remove ' + library.get(id).name}
                onClick={() => {
                  remove(id)
                  resetFilter()
                }}
              >
                {library.get(id).name}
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
          ) : !matches.length ? (
            <>
              <p id="scope">
                None of the {library.data.diseases.length} conditions in this
                library lists all your selections. This does not rule out any
                condition.
              </p>
              <div className="panel blank">
                <Activity size={42} />
                <h3>No shared record</h3>
                <p>Remove a symptom to explore a broader set of records.</p>
              </div>
            </>
          ) : (
            <>
              <p id="scope">
                {count === 1
                  ? 'Each record lists this symptom.'
                  : 'Each record lists every selected symptom.'}{' '}
                Results are alphabetical. The tests are for reference only.
              </p>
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
        </section>
      </div>
    </section>
  )
}
