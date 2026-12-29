import { lazy, Suspense, useEffect, useMemo, useState } from 'react'
import type { LibraryData } from '../../scripts/library'
import { catalog } from '../lib/library'
import { Header } from './Header'
import { Explorer } from './Explorer'
import { Library } from './Library'
import { Developers } from './Developers'
import { Directory } from './Directory'
const Graph = lazy(() => import('./Graph'))

export default function App({
  data,
  termCount,
}: {
  data: LibraryData
  termCount: number
}) {
  const library = useMemo(() => catalog(data), [data])
  const [hash, setHash] = useState('')
  const [selected, select] = useState<string[]>([])
  useEffect(() => {
    const route = () => setHash(location.hash.slice(1))
    route()
    window.addEventListener('hashchange', route)
    return () => window.removeEventListener('hashchange', route)
  }, [])
  const [page, ...parts] = hash.split('/')
  const id = parts.join('/')
  const section = page === 'api' ? 'developers' : page
  useEffect(() => {
    if (!id || ['graph', 'directory'].includes(section)) window.scrollTo(0, 0)
  }, [section, id])
  return (
    <>
      <Header page={section} />
      <main className="wrap">
        <Suspense fallback={<p role="status">Loading graph…</p>}>
          {section === 'explorer' ? (
            <Explorer library={library} selected={selected} select={select} />
          ) : section === 'directory' ? (
            <Directory library={library} id={id} />
          ) : section === 'developers' ? (
            <Developers library={library} termCount={termCount} />
          ) : section === 'graph' ? (
            <Graph library={library} id={id || 'type-2-diabetes'} />
          ) : (
            <Library
              library={library}
              page={section}
              id={id}
              exploring={selected.length > 0}
              termCount={termCount}
            />
          )}
        </Suspense>
      </main>
    </>
  )
}
