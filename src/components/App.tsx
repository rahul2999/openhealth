import { useEffect, useMemo, useState } from 'react'
import type { LibraryData } from '../../scripts/library'
import { catalog, groups, path } from '../lib/library'
import { Header } from './Header'
import { Explorer } from './Explorer'
import { Library } from './Library'

function Api() {
  const examples = [
    'index',
    ...groups,
    'diseases/hypothyroidism',
    'symptoms/fatigue',
    'tests/tsh',
    'by-symptom/fatigue',
    'by-test/tsh',
  ]
  return (
    <section id="api">
      <h1>JSON API</h1>
      <p>
        Use these read-only files without an API key. Paths are relative to the
        site root. Open the manifest to discover collections and record counts.
      </p>
      <div id="paths">
        {examples.map((key) => (
          <a key={key} href={path(key)} target="_blank" rel="noopener">
            GET {path(key)} ↗
          </a>
        ))}
      </div>
      <h2>Find conditions associated with fatigue</h2>
      <pre>
        <code>{`const response = await fetch('./api/v1/by-symptom/fatigue.json')
const { diseases } = await response.json()
console.log(diseases)`}</code>
      </pre>
      <p>
        Lookups return condition IDs. Resolve each ID using{' '}
        <code>{'api/v1/diseases/{id}.json'}</code>. Filter multiple lists in
        your own code. The order does not indicate likelihood.
      </p>
    </section>
  )
}

export default function App({ data }: { data: LibraryData }) {
  const library = useMemo(() => catalog(data), [data])
  const [hash, setHash] = useState('')
  const [selected, select] = useState<string[]>([])
  useEffect(() => {
    function route() {
      setHash(location.hash.slice(1))
    }
    route()
    window.addEventListener('hashchange', route)
    return () => window.removeEventListener('hashchange', route)
  }, [])
  const [page, id] = hash.split('/')
  useEffect(() => {
    if (page === 'api' || page === 'explorer' || page === 'library')
      window.scrollTo(0, 0)
  }, [page])
  return (
    <>
      <Header page={page} />
      <main className="wrap">
        {page === 'explorer' ? (
          <Explorer library={library} selected={selected} select={select} />
        ) : page === 'api' ? (
          <Api />
        ) : (
          <Library
            library={library}
            page={page}
            id={id}
            exploring={selected.length > 0}
          />
        )}
      </main>
    </>
  )
}
