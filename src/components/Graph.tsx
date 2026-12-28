import { useEffect, useMemo, useRef, useState } from 'react'
import cytoscape from 'cytoscape'
import { Maximize, Minus, Plus, Search, Network } from 'lucide-react'
import { type Catalog, href } from '../lib/library'
import {
  type Kind,
  type Neighborhood,
  clinicalGraph,
  termGraph,
} from '../lib/graph'
import { useDirectory } from './Directory'

const styles: Record<Kind, [string, string, string]> = {
  diseases: ['Condition', '#e6eaff', '#4547a1'],
  symptoms: ['Symptom', '#e0f5f0', '#007462'],
  tests: ['Blood test', '#fff0da', '#975116'],
  biomarkers: ['Biomarker', '#fce6ef', '#a93465'],
  parents: ['Broader term', '#e6eaff', '#4547a1'],
  children: ['Narrower term', '#e0f5f0', '#007462'],
  term: ['Disease term', '#d7e8f6', '#234364'],
}
function Canvas({ model }: { model: Neighborhood }) {
  const box = useRef<HTMLDivElement>(null)
  const ref = useRef<cytoscape.Core | null>(null)
  useEffect(() => {
    const { center, neighbors } = model
    const container = box.current!
    const narrow = container.clientWidth < 520
    const nodes = [center, ...neighbors].map((v, i) => {
      const n = neighbors.length
      const angle = (2 * Math.PI * (i - 1)) / n - Math.PI / 2
      const radius = Math.max(245, n * 29)
      const side = Math.ceil(n / 2)
      const vertical = i <= side ? -1 : 1
      const j = i <= side ? i - 1 : i - 1 - side
      const half = i <= side ? side : n - side
      const column = half % 2 === 1 && j === half - 1 ? 0 : j % 2 === 0 ? -1 : 1
      const position = narrow
        ? { x: column * 96, y: vertical * (91 + Math.floor(j / 2) * 87) }
        : { x: Math.cos(angle) * radius, y: Math.sin(angle) * radius * 0.76 }
      const title = v.name.length > 49 ? v.name.slice(0, 46) + '…' : v.name
      return {
        data: {
          id: v.id,
          label: title.replace(/[^ ]{18,}/g, (word) => word.slice(0, 16) + '…'),
          fill: i ? styles[v.kind][1] : '#073d37',
          ink: i ? styles[v.kind][2] : '#ffffff',
          line: styles[v.kind][2],
        },
        position: i ? position : { x: 0, y: 0 },
      }
    })
    const cy = cytoscape({
      container,
      elements: [
        ...nodes,
        ...neighbors.map((v) => ({
          data: { source: center.id, target: v.id },
        })),
      ],
      layout: { name: 'preset', fit: false },
      minZoom: 0.15,
      maxZoom: 3,
      boxSelectionEnabled: false,
      autounselectify: true,
      style: [
        {
          selector: 'node',
          style: {
            label: 'data(label)',
            color: 'data(ink)',
            'background-color': 'data(fill)',
            'border-color': 'data(line)',
            'border-width': 1.3,
            'font-family': 'system-ui',
            'font-size': 14,
            'font-weight': 600,
            'text-valign': 'center',
            'text-halign': 'center',
            'text-max-width': '149px',
            'text-wrap': 'wrap',
            width: 166,
            height: 68,
            shape: 'round-rectangle',
          },
        },
        {
          selector: 'edge',
          style: {
            width: 2,
            'line-color': '#98bcb5',
            'curve-style': 'straight',
          },
        },
      ],
    })
    ref.current = cy
    cy.on('tap', 'node', (e) => {
      const id = e.target.id()
      if (id !== center.id) location.hash = 'graph/' + id
    })
    cy.on('mouseover', 'node', () => {
      container.style.cursor = 'pointer'
    })
    cy.on('mouseout', 'node', () => {
      container.style.cursor = 'grab'
    })
    const observer = new ResizeObserver(() => {
      cy.resize()
      cy.fit(undefined, 24)
    })
    observer.observe(container)
    return () => {
      observer.disconnect()
      cy.destroy()
      ref.current = null
    }
  }, [model])
  function zoom(factor: number) {
    const cy = ref.current
    if (cy)
      cy.zoom({
        level: cy.zoom() * factor,
        renderedPosition: { x: cy.width() / 2, y: cy.height() / 2 },
      })
  }
  return (
    <div className="visual">
      <div className="graph-canvas" ref={box} aria-hidden="true" />
      <div className="graph-tools">
        <button aria-label="Zoom in" onClick={() => zoom(1.25)}>
          <Plus />
        </button>
        <button aria-label="Zoom out" onClick={() => zoom(0.8)}>
          <Minus />
        </button>
        <button
          aria-label="Fit graph"
          onClick={() => ref.current?.fit(undefined, 24)}
        >
          <Maximize />
        </button>
      </div>
    </div>
  )
}

export default function Graph({
  library,
  id,
}: {
  library: Catalog
  id: string
}) {
  const hierarchy = id.startsWith('DOID:')
  const { value, error } = useDirectory(hierarchy)
  const [query, setQuery] = useState('')
  const [kind, filter] = useState<Kind | 'all'>('all')
  const [offset, setOffset] = useState(0)
  const item = library.lookup.get(id)
  const term = hierarchy ? value?.map.get(id) : undefined
  const model = useMemo(
    () =>
      item
        ? clinicalGraph(library, item)
        : term && value
          ? termGraph(value.map, term)
          : null,
    [item, library, term, value],
  )
  const neighbors = useMemo(
    () =>
      model?.neighbors.filter((v) => kind === 'all' || v.kind === kind) ?? [],
    [model, kind],
  )
  const view = useMemo(
    () =>
      model && { ...model, neighbors: neighbors.slice(offset, offset + 10) },
    [model, neighbors, offset],
  )
  const choices = query.trim()
    ? ((hierarchy ? value?.find(query) : library.search(query, 'all'))?.slice(
        0,
        8,
      ) ?? [])
    : []
  if (hierarchy && !value)
    return (
      <p role="status">
        {error
          ? 'Directory unavailable. Please reload.'
          : 'Loading the disease hierarchy…'}
      </p>
    )
  if (!model || !view)
    return <a href="#graph">Unknown record. Open the default graph →</a>
  const kinds = [...new Set(model.neighbors.map((v) => v.kind))]
  const caption = hierarchy
    ? 'Explore broader and narrower terms in the Disease Ontology.'
    : 'Follow sourced links between symptoms, conditions, tests and biomarkers.'
  return (
    <section id="graph">
      <div className="title">
        <div>
          <h1>Knowledge graph</h1>
          <p>{caption}</p>
        </div>
        <div className="modes">
          <a
            aria-current={!hierarchy}
            href={'#graph/' + (term?.profile ?? 'type-2-diabetes')}
          >
            Clinical links
          </a>
          <a
            aria-current={hierarchy}
            href={
              '#graph/' +
              ((item?.group === 'diseases' && item.doid) || 'DOID:9352')
            }
          >
            Disease hierarchy
          </a>
        </div>
      </div>
      <div className="graph-layout">
        <div className="panel stage">
          <div className="filters">
            {(['all', ...kinds] as const).map((k) => (
              <button
                key={k}
                aria-pressed={k === kind}
                onClick={() => {
                  filter(k)
                  setOffset(0)
                }}
              >
                {k === 'all' ? (
                  'All links'
                ) : (
                  <>
                    <i style={{ background: styles[k][2] }} />
                    {styles[k][0]}
                  </>
                )}
              </button>
            ))}
          </div>
          <Canvas model={view} />
          <div className="graph-note">
            Select a node to center it. Drag to reposition. Zoom or fit to
            explore.
          </div>
        </div>
        <aside className="panel">
          <label className="search">
            <Search size={18} />
            <input
              aria-label="Search graph"
              placeholder={
                hierarchy ? 'Find a disease term…' : 'Find a linked record…'
              }
              value={query}
              type="search"
              onChange={(e) => setQuery(e.target.value)}
            />
          </label>
          {query.trim() && (
            <div className="graph-results">
              {choices.length
                ? choices.map((c) => (
                    <a
                      key={c.id}
                      onClick={() => setQuery('')}
                      href={'#graph/' + c.id}
                    >
                      {c.name}
                      <small>{'group' in c ? styles[c.group][0] : c.id}</small>
                    </a>
                  ))
                : 'No records found.'}
            </div>
          )}
          <span className="badge">
            <Network size={15} /> {styles[model.center.kind][0]}
          </span>
          <h2>{model.center.name}</h2>
          <p>
            {item?.summary ??
              term?.definition?.replaceAll('_', ' ') ??
              term?.id}
          </p>
          <a
            className="detail-link"
            href={item ? href(item) : '#directory/' + id}
          >
            Record and sources →
          </a>
          <div className="block">
            <div className="title">
              <h3>Connections ({neighbors.length})</h3>
              {neighbors.length > 10 && (
                <div className="pager">
                  <button
                    disabled={!offset}
                    onClick={() => setOffset(offset - 10)}
                  >
                    Previous
                  </button>
                  <button
                    disabled={offset + 10 >= neighbors.length}
                    onClick={() => setOffset(offset + 10)}
                  >
                    Next
                  </button>
                </div>
              )}
            </div>
            {neighbors.length > 10 && (
              <small>
                Showing {offset + 1}–{offset + view.neighbors.length} of{' '}
                {neighbors.length}
              </small>
            )}
            <div className="connections">
              {view.neighbors.map((n) => (
                <a key={n.id} href={'#graph/' + n.id}>
                  <i style={{ background: styles[n.kind][2] }} />
                  {n.name}
                  <small>{styles[n.kind][0]}</small>
                </a>
              ))}
            </div>
          </div>
        </aside>
      </div>
    </section>
  )
}
