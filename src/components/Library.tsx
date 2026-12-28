import { useEffect, useRef, useState } from 'react'
import { ChevronRight, Copy, Search } from 'lucide-react'
import {
  type Catalog,
  type Entry,
  href,
  path,
  labels,
  groups,
} from '../lib/library'
import { observeHelix } from '../lib/art'
import { Icon } from './Icon'
import { Button } from './ui/button'

type Category = keyof typeof labels
type Props = { library: Catalog; page: string; id?: string; exploring: boolean }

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
      : [{ label: 'conditions', ids: item.diseases }]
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
        <span className="badge">Draft</span>
      </div>
      <p>{item.summary}</p>
      {related.map(({ label, ids }) => (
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

export function Library({ library, page, id, exploring }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const input = useRef<HTMLInputElement>(null)
  const [query, setQuery] = useState('')
  const [descending, setDescending] = useState(false)
  const [category, setCategory] = useState<Category>('diseases')
  const selected = id ? library.lookup.get(id) : undefined
  const detail = selected?.group === page ? selected : undefined
  const group = detail?.group ?? category
  const matches = library.search(detail ? '' : query, group)
  if (descending) matches.reverse()
  const active = detail ?? matches[0]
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
      setQuery('')
      if (
        matchMedia('(max-width:840px)').matches ||
        document.querySelector('#browser')!.getBoundingClientRect().top < 0
      )
        document.querySelector('#tabs')?.scrollIntoView()
      const row = document.querySelector<HTMLElement>('.row[aria-current=true]')
      const list = document.querySelector<HTMLElement>('#list')
      if (row && list)
        list.scrollTop =
          row.offsetTop - (list.firstElementChild as HTMLElement).offsetTop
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
        <h1>Health library</h1>
        <p>
          Explore connections between conditions, symptoms, and blood tests.
        </p>
        <label className="search">
          <Search size={23} />
          <input
            type="search"
            placeholder="Search the library…"
            aria-label="Search the library"
            autoComplete="off"
            ref={input}
            value={query}
            onChange={(e) =>
              browse(e.target.value ? 'all' : 'diseases', e.target.value)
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
            onClick={() => browse(key, query)}
          >
            {labels[key]}
            <span>
              {key === 'all' ? library.lookup.size : library.data[key].length}
            </span>
          </button>
        ))}
      </div>
      <div id="browser" className={detail ? 'open' : ''}>
        <section>
          <div id="toolbar">
            <span id="count" aria-live="polite">
              {matches.length} {matches.length === 1 ? 'entry' : 'entries'}
            </span>
            <button id="sort" onClick={() => setDescending(!descending)}>
              {descending ? 'Z–A ↑' : 'A–Z ↓'}
            </button>
          </div>
          <div id="list">
            {matches.map((item) => (
              <a
                className="row"
                key={item.id}
                href={href(item)}
                aria-current={item === active}
              >
                <Icon item={item} />
                <div>
                  {item.name}
                  <small>
                    {item.group === 'diseases'
                      ? item.category
                      : item.group === 'tests'
                        ? item.aliases[0]
                        : 'Symptom'}
                  </small>
                </div>
                <ChevronRight size={17} />
              </a>
            ))}
            {!matches.length &&
              'No entries found. Try another name or abbreviation.'}
          </div>
        </section>
        <article tabIndex={-1}>
          {active ? (
            <Details
              key={active.id}
              library={library}
              item={active}
              exploring={exploring}
            />
          ) : (
            'Try another name or abbreviation, or select another category.'
          )}
        </article>
      </div>
    </section>
  )
}
