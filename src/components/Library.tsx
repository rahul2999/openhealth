import { useEffect, useRef, useState, useMemo } from 'react'
import { ChevronRight, Copy, Search } from 'lucide-react'
import {
  type Catalog,
  type Entry,
  href,
  path,
  labels,
  groups,
} from '../lib/library'
import { conditions } from '../lib/conditions'
import { useDirectory, TermRecord } from './Directory'
import { useClinical } from './Clinical'
import { LibraryRows, type Row } from './LibraryRows'
import { observeHelix } from '../lib/art'
import { Icon } from './Icon'
import { Button } from './ui/button'

type Category = keyof typeof labels
type Props = {
  library: Catalog
  page: string
  id?: string
  exploring: boolean
  termCount: number
}

function Details({
  item,
  library,
  exploring,
}: {
  item: Entry
  library: Catalog
  exploring: boolean
}) {
  const [fallback, setFallback] = useState('')
  const [copied, setCopied] = useState(false)
  const related =
    item.group === 'diseases'
      ? [
          { label: 'symptoms', ids: item.symptoms },
          { label: 'blood tests', ids: item.tests },
        ]
      : item.group === 'biomarkers'
        ? [{ label: 'blood tests', ids: item.tests }]
        : [
            { label: 'conditions', ids: item.diseases },
            ...(item.group === 'tests'
              ? [{ label: 'biomarkers', ids: item.biomarkers }]
              : []),
          ]
  async function copy() {
    const text = JSON.stringify(
      {
        notice:
          'Educational drafts without clinical review. Associations are incomplete and cannot diagnose, exclude disease or recommend tests.',
        record: item,
        related: related.flatMap((g) => g.ids.map(library.get)),
      },
      null,
      2,
    )
    try {
      await navigator.clipboard.writeText(text)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      setFallback(text)
    }
  }
  return (
    <>
      {exploring && (
        <a id="return-explorer" href="#explorer">
          ← Back to explorer
        </a>
      )}
      <a id="back" href={'#' + item.group}>
        ← Back to list
      </a>
      <div className="title">
        <Icon item={item} />
        <div>
          <h2>{item.name}</h2>
          <small>{item.aliases.join(' · ')}</small>
        </div>
        <span className="badge">Unreviewed</span>
      </div>
      <p>{item.summary}</p>
      {item.group === 'diseases' && !item.tests.length && (
        <small>No blood test links recorded.</small>
      )}
      <div className="links jump">
        <a href={'#graph/' + item.id}>View in graph →</a>
        {item.group === 'diseases' && item.doid && (
          <a href={'#directory/' + item.doid}>
            {item.doid} · Clinical evidence →
          </a>
        )}
      </div>
      {related
        .filter((g) => g.ids.length)
        .map(({ label, ids }) => (
          <div key={label} className="block">
            <h3>Related {label}</h3>
            <div className="links">
              {ids.map((id) => (
                <a key={id} href={href(library.get(id))}>
                  {library.get(id).name}
                  <ChevronRight size={14} />
                </a>
              ))}
            </div>
          </div>
        ))}
      <details className="block">
        <summary>
          Sources ({item.sources.length}) · Awaiting clinical review
        </summary>
        {item.sources.map((s) => (
          <a key={s.url} href={s.url} target="_blank" rel="noopener noreferrer">
            {s.title} ↗
          </a>
        ))}
      </details>
      <div className="actions">
        {fallback ? (
          <textarea
            aria-label="Select and copy context"
            readOnly
            value={fallback}
            onFocus={(e) => e.target.select()}
          />
        ) : (
          <Button id="copy" onClick={copy}>
            <Copy />
            {copied ? 'Copied!' : 'Copy AI context'}
          </Button>
        )}
        <a
          target="_blank"
          rel="noopener"
          href={path(item.group + '/' + item.id)}
        >
          View JSON ↗
        </a>
      </div>
    </>
  )
}

export function Library({ library, page, id, exploring, termCount }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const input = useRef<HTMLInputElement>(null)
  const [query, setQuery] = useState('')
  const [descending, setDescending] = useState(false)
  const [category, setCategory] = useState<Category>(
    page === 'tests' || page === 'biomarkers' ? page : 'diseases',
  )
  const { value: directory, error } = useDirectory()
  const { data: index, error: clinicalError } = useClinical()
  const total = termCount + library.data.diseases.filter((d) => !d.doid).length
  const rows = useMemo(() => {
    const map = new Map<string, Row>()
    const add = (row: Row) => map.set(row.id, row)
    for (const item of library.lookup.values()) {
      add({
        id: item.id,
        name: item.name,
        group: item.group,
        item,
        keys: [item.name, ...item.aliases, item.id].map((s) => s.toLowerCase()),
      })
    }
    if (directory)
      for (const d of conditions(library.data.diseases, directory.data)) {
        add({
          id: d.id,
          name: d.name,
          group: 'diseases',
          doid: d.doid,
          item: library.lookup.get(d.id),
          keys: [d.name, ...d.aliases, d.id, d.doid ?? ''].map((s) =>
            s.toLowerCase(),
          ),
        })
      }
    return map
  }, [library, directory])
  const selected = id
    ? rows.get(directory?.map.get(id)?.profile ?? id)
    : undefined
  const detail = selected?.group === page ? selected : undefined
  const group = detail?.group ?? category
  const lab = group === 'tests' || group === 'biomarkers'
  const matches = useMemo(() => {
    const needle = query.toLowerCase().trim()
    const words = needle.split(/\s+/)
    const suggestions = new Set(
      needle ? library.search(needle, group).map((i) => i.id) : [],
    )
    function score(row: Row) {
      if (!needle) return 0
      if (row.keys.includes(needle)) return 0
      return row.keys.some((s) => s.startsWith(needle)) ? 1 : 2
    }
    return [...rows.values()]
      .filter(
        (row) =>
          (group === 'all' || row.group === group) &&
          (!needle ||
            suggestions.has(row.id) ||
            words.every((w) => row.keys.some((k) => k.includes(w)))),
      )
      .sort(
        (a, b) =>
          score(a) - score(b) ||
          (descending ? -1 : 1) * a.name.localeCompare(b.name, 'en'),
      )
  }, [rows, library, group, query, descending])
  const active = detail ?? matches[0]
  const term = active?.doid ? directory?.map.get(active.doid) : undefined
  const loading =
    !directory && !error && (group === 'all' || group === 'diseases')
  useEffect(() => observeHelix(canvas.current!), [])
  useEffect(() => {
    function shortcut(event: KeyboardEvent) {
      if (
        event.key === '/' &&
        !['INPUT', 'TEXTAREA'].includes(document.activeElement?.tagName ?? '')
      ) {
        event.preventDefault()
        input.current?.focus()
      }
    }
    window.addEventListener('keydown', shortcut)
    return () => window.removeEventListener('keydown', shortcut)
  }, [])
  useEffect(() => {
    if (page === 'library' || !page) {
      setQuery('')
      setCategory('diseases')
    } else if (Object.hasOwn(labels, page)) setCategory(page as Category)
    if (detail) {
      if (!matches.some((m) => m.id === detail.id)) setQuery('')
      if (
        matchMedia('(max-width:840px)').matches ||
        document.querySelector('#browser')!.getBoundingClientRect().top < 0
      )
        document.querySelector('#tabs')?.scrollIntoView()
    }
  }, [page, detail])
  function browse(next: Category, value: string) {
    setCategory(next)
    setQuery(value)
    if (location.hash !== '#' + next) {
      history.replaceState(null, '', '#' + next)
      window.dispatchEvent(new Event('hashchange'))
    }
  }
  return (
    <section id="library">
      <div className="hero">
        <canvas ref={canvas} aria-hidden="true" />
        <h1>{lab ? labels[group] : 'Health library'}</h1>
        <p>
          {group === 'tests'
            ? 'Explore what each blood test measures and its linked conditions.'
            : group === 'biomarkers'
              ? 'Find individual measurements and the blood tests that report them.'
              : 'Explore connections between conditions, symptoms, and blood tests.'}
        </p>
        <label className="search">
          <Search size={23} />
          <input
            type="search"
            placeholder={
              lab
                ? 'Search ' + labels[group].toLowerCase() + '…'
                : 'Search the library…'
            }
            aria-label="Search the library"
            autoComplete="off"
            ref={input}
            value={query}
            onChange={(e) =>
              browse(
                lab ? group : e.target.value ? 'all' : 'diseases',
                e.target.value,
              )
            }
          />
          <kbd>/</kbd>
        </label>
      </div>
      <div id="tabs" aria-label="Record types">
        {(['all', ...groups] as const).map((key) => (
          <button
            key={key}
            data-group={key}
            aria-pressed={key === group}
            onClick={() => browse(key, '')}
          >
            {labels[key]}
            <span>
              {(key === 'all'
                ? library.lookup.size - library.data.diseases.length + total
                : key === 'diseases'
                  ? total
                  : library.data[key].length
              ).toLocaleString('en-US')}
            </span>
          </button>
        ))}
      </div>
      {!lab && !detail && (
        <a className="directory-jump" href="#directory">
          Filter by clinical coverage →
        </a>
      )}
      {error && (
        <p role="alert">
          Directory unavailable. Showing authored records only. Reload to retry.
        </p>
      )}
      {clinicalError && (
        <p role="alert">Clinical evidence unavailable. Reload to retry.</p>
      )}
      <div id="browser" className={detail ? 'open' : ''}>
        <section>
          <div id="toolbar">
            <span id="count" aria-live="polite">
              {loading
                ? 'Loading conditions…'
                : matches.length.toLocaleString('en-US') +
                  (matches.length === 1 ? ' entry' : ' entries')}
            </span>
            <button id="sort" onClick={() => setDescending(!descending)}>
              {descending ? 'Z–A ↑' : 'A–Z ↓'}
            </button>
          </div>
          {matches.length ? (
            <LibraryRows
              rows={matches}
              active={active}
              detail={!!detail}
              index={index}
            />
          ) : (
            !loading && 'No entries found. Try another name or abbreviation.'
          )}
        </section>
        {term && !active?.item && directory ? (
          <TermRecord
            key={term.id}
            back="#diseases"
            library={library}
            directory={directory}
            term={term}
            index={index}
          />
        ) : (
          <article tabIndex={-1}>
            {active?.item ? (
              <Details
                key={active.id}
                library={library}
                item={active.item}
                exploring={exploring}
              />
            ) : loading ? (
              'Loading conditions…'
            ) : (
              'Try another name or abbreviation, or select another category.'
            )}
          </article>
        )}
      </div>
    </section>
  )
}
