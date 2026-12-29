import { useEffect, useRef, useState } from 'react'
import cytoscape from 'cytoscape'
import { Download, Maximize, Minimize, Minus, Plus, Scan } from 'lucide-react'
import type { Kind, Vertex } from '../lib/graph'
import { edgeLabel, type Scene, type Link } from '../lib/network'

export const style: Record<Kind, [string, string, string]> = {
  diseases: ['Condition', '#5657b2', 'M9 3h6v6h6v6h-6v6H9v-6H3V9h6z'],
  symptoms: ['Symptom', '#048578', 'M2 12h5l3-9 4 18 3-9h5'],
  tests: [
    'Blood test',
    '#c66a16',
    'M14 3l7 7M16 5L4 17a3 3 0 0 0 4 4L20 9M8 13h8',
  ],
  biomarkers: [
    'Biomarker',
    '#b94276',
    'M12 2C10 6 5 11 5 15a7 7 0 0 0 14 0c0-4-5-9-7-13zM9 15q0 3 3 3',
  ],
  features: [
    'Reported feature',
    '#316db0',
    'M6 5h12v16H6zM10 3h4v4h-4zM9 12h6m-6 4h4',
  ],
  parents: ['Broader term', '#5657b2', 'M12 21V3m-7 7 7-7 7 7'],
  children: ['Narrower term', '#048578', 'M12 3v18m-7-7 7 7 7-7'],
  term: [
    'Disease term',
    '#236789',
    'M9 3h6v6H9zM12 9v4M5 16v-3h14v3M2 16h6v6H2zM16 16h6v6h-6z',
  ],
}
const icon = (kind: Kind) =>
  'data:image/svg+xml;charset=utf-8,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 24 24"><path d="' +
      style[kind][2] +
      '" fill="none" stroke="white" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  )
type Point = { x: number; y: number }
type Layout = 'network' | 'path' | 'shared'
function positions(scene: Scene, layout: Layout, narrow: boolean) {
  const { vertices, edges } = scene
  const result = new Map<string, Point>()
  const put = (v: Vertex, x: number, y: number) => result.set(v.id, { x, y })
  const row = (vs: Vertex[], y: number, gap: number) =>
    vs.forEach((v, i) => put(v, (i - (vs.length - 1) / 2) * gap, y))
  if (layout === 'path') {
    const cols = narrow ? 1 : Math.min(4, vertices.length)
    for (let j = 0; j < vertices.length; j += cols) {
      const vs = vertices.slice(j, j + cols)
      if ((j / cols) % 2) vs.reverse()
      row(vs, (j / cols) * (narrow ? 185 : 186), 208)
    }
  } else if (layout === 'shared') {
    const vs = vertices.slice(2)
    if (narrow) {
      put(vertices[0], 0, -148)
      put(vertices[1], 0, 148)
      row(vs, 0, 148)
    } else {
      put(vertices[0], -234, 0)
      put(vertices[1], 234, 0)
      vs.forEach((v, i) => put(v, 0, (i - (vs.length - 1) / 2) * 114))
    }
  } else {
    const center = vertices[0]
    put(center, 0, 0)
    const leaves = vertices.slice(1)
    const first = leaves.filter((v) =>
      edges.some(
        (e) =>
          [e.source, e.target].includes(v.id) &&
          [e.source, e.target].includes(center.id),
      ),
    )
    const extra = leaves.filter((v) => !first.includes(v))
    const branches = first.filter((v) =>
      extra.some((w) =>
        edges.some((e) => e.source === v.id && e.target === w.id),
      ),
    )
    const group = first.filter((v) => !branches.includes(v))
    const split = branches.length
      ? Math.min(5, group.length)
      : Math.ceil(group.length / 2)
    const left = group.slice(0, split)
    const right = [...group.slice(split), ...branches]
    if (narrow) {
      const stack = (vs: Vertex[], dir: number, start: number) => {
        for (let j = 0; j < vs.length; j += 2)
          row(vs.slice(j, j + 2), dir * (start + j / 2) * 126, 158)
      }
      stack(left, -1, 1)
      stack(right, 1, 1)
      stack(extra, 1, 1 + Math.ceil(right.length / 2))
    } else {
      const column = (vs: Vertex[], x: number) =>
        vs.forEach((v, i) => {
          const k = i - (vs.length - 1) / 2
          const spacing = vs.length <= 3 ? 162 : 116
          put(v, x - Math.sign(x) * Math.abs(k) * 28, k * spacing)
        })
      column(left, -241)
      column(right, extra.length ? 202 : 241)
      column(extra, 400)
    }
  }
  return result
}
function shortLabel(name: string) {
  const words = name.replace(/\S{19,}/g, (s) => s.slice(0, 16) + '…')
  return words.length > 44 ? words.slice(0, 41).trim() + '…' : words
}
export function GraphCanvas({
  scene,
  layout,
  visit,
  inspect,
  highlight,
}: {
  scene: Scene
  layout: Layout
  visit: (v: Vertex) => void
  inspect: (e: Link) => void
  highlight?: string
}) {
  const box = useRef<HTMLDivElement>(null)
  const ref = useRef<cytoscape.Core | null>(null)
  const handlers = useRef({ visit, inspect })
  const [large, expand] = useState(false)
  const [hover, show] = useState('')
  useEffect(() => {
    handlers.current = { visit, inspect }
  }, [visit, inspect])
  useEffect(() => {
    if (!large) return
    const close = (e: KeyboardEvent) => {
      if (e.key === 'Escape') expand(false)
    }
    window.addEventListener('keydown', close)
    return () => window.removeEventListener('keydown', close)
  }, [large])
  useEffect(() => {
    const container = box.current!
    const { vertices, hubs, edges } = scene
    const byId = new Map(vertices.map((v) => [v.id, v]))
    let narrow = container.clientWidth < 510
    const coords = positions(scene, layout, narrow)
    show('')
    const nodes = vertices.map((v) => {
      const focus = hubs.includes(v.id)
      return {
        position: coords.get(v.id),
        classes: focus ? 'hub' : '',
        data: {
          id: v.id,
          label: shortLabel(v.name),
          icon: icon(v.kind),
          fill: focus ? '#073e38' : style[v.kind][1],
        },
      }
    })
    const cy = cytoscape({
      container,
      elements: [
        ...nodes,
        ...edges.map((e, i) => ({
          data: {
            ...e,
            id: 'edge-' + i,
            i,
            caption: layout === 'path' ? edgeLabel(e, vertices[i].id) : '',
            color: style[byId.get(e.target)!.kind][1],
          },
          classes:
            (e.relation === 'assay' || e.relation === 'mapping'
              ? 'indirect '
              : '') + (e.relation === 'hierarchy' ? 'arrow' : ''),
        })),
      ],
      layout: { name: 'preset', fit: false },
      minZoom: 0.08,
      maxZoom: 4,
      autounselectify: true,
      boxSelectionEnabled: false,
      style: [
        {
          selector: 'node',
          style: {
            width: 46,
            height: 46,
            'background-color': 'data(fill)',
            'background-image': 'data(icon)',
            'background-width': '54%',
            'background-height': '54%',
            'border-color': 'data(fill)',
            'border-width': 6,
            'border-opacity': 0.12,
            label: 'data(label)',
            color: '#1b3739',
            'font-family': 'system-ui',
            'font-weight': 600,
            'font-size': 15,
            'text-max-width': '144px',
            'text-wrap': 'wrap',
            'text-valign': 'bottom',
            'text-margin-y': 10,
            'text-background-color': '#fbfdfc',
            'text-background-opacity': 0.95,
            'text-background-padding': '2px',
            'text-background-shape': 'roundrectangle',
          },
        },
        {
          selector: '.hub',
          style: {
            width: 66,
            height: 66,
            'font-size': 16,
            'border-width': 9,
            'border-color': '#0c967e',
            'border-opacity': 0.18,
            'text-margin-y': 13,
          },
        },
        {
          selector: 'edge',
          style: {
            width: 2,
            'line-color': 'data(color)',
            'line-opacity': 0.48,
            'curve-style': 'straight',
            'target-arrow-color': 'data(color)',
            label: 'data(caption)',
            'font-size': 12,
            'font-weight': 600,
            'font-family': 'system-ui',
            color: '#436060',
            'text-background-color': '#fbfdfc',
            'text-background-opacity': 1,
            'text-background-padding': '4px',
          },
        },
        { selector: '.arrow', style: { 'target-arrow-shape': 'triangle' } },
        {
          selector: '.indirect',
          style: { 'line-style': 'dashed', 'line-dash-pattern': [5, 4] },
        },
        { selector: '.dim', style: { opacity: 0.23 } },
        { selector: 'edge.lit', style: { width: 3.5, 'line-opacity': 1 } },
        {
          selector: 'node.lit',
          style: { 'border-opacity': 0.3, 'border-width': 9 },
        },
      ],
    })
    ref.current = cy
    const fit = () => {
      cy.resize()
      cy.fit(undefined, 22)
      if (cy.zoom() > 1.22) {
        cy.zoom(1.22)
        cy.center()
      }
    }
    fit()
    const observer = new ResizeObserver(() => {
      const next = container.clientWidth < 510
      if (narrow !== next) {
        narrow = next
        const updated = positions(scene, layout, narrow)
        cy.nodes().positions((n) => updated.get(n.id())!)
      }
      fit()
    })
    observer.observe(container)
    cy.on('tap', 'node', (e) =>
      handlers.current.visit(byId.get(e.target.id())!),
    )
    cy.on('tap', 'edge', (e) =>
      handlers.current.inspect(edges[e.target.data('i')]),
    )
    cy.on('mouseover', 'node,edge', (e) => {
      container.style.cursor = 'pointer'
      const el = e.target
      const related = el.isNode()
        ? el.closedNeighborhood()
        : el.union(el.connectedNodes())
      cy.elements().difference(related).addClass('dim')
      related.edges().addClass('lit')
      el.addClass('lit')
      if (el.isNode()) show(byId.get(el.id())!.name)
      else {
        const edge = edges[el.data('i')]
        show(
          byId.get(edge.source)!.name +
            ' ' +
            edgeLabel(edge, edge.source) +
            ' ' +
            byId.get(edge.target)!.name,
        )
      }
    })
    cy.on('mouseout', 'node,edge', () => {
      container.style.cursor = 'grab'
      cy.elements().removeClass('dim lit')
      show('')
    })
    return () => {
      observer.disconnect()
      cy.destroy()
      ref.current = null
    }
  }, [scene, layout])
  useEffect(() => {
    const cy = ref.current
    if (!cy) return
    cy.elements().removeClass('dim lit')
    if (highlight) {
      const n = cy.getElementById(highlight)
      if (!n.length) return
      cy.elements().difference(n.closedNeighborhood()).addClass('dim')
      n.addClass('lit')
      n.connectedEdges().addClass('lit')
    }
  }, [highlight, scene])
  function zoom(by: number) {
    const cy = ref.current
    if (cy)
      cy.zoom({
        level: cy.zoom() * by,
        renderedPosition: { x: cy.width() / 2, y: cy.height() / 2 },
      })
  }
  function download() {
    const cy = ref.current
    if (!cy) return
    const a = document.createElement('a')
    a.download = 'openhealth-graph.png'
    a.href = cy.png({ full: true, bg: '#fbfdfc', scale: 2 })
    a.click()
  }
  return (
    <div className={'visual' + (large ? ' enlarged' : '')}>
      <div className="graph-canvas" ref={box} aria-hidden="true" />
      <div className="graph-bar">
        <span>
          {hover ||
            scene.vertices.length + ' nodes · ' + scene.edges.length + ' links'}
        </span>
        <div className="graph-tools">
          <button
            aria-label="Zoom out"
            title="Zoom out"
            onClick={() => zoom(0.8)}
          >
            <Minus />
          </button>
          <button
            aria-label="Zoom in"
            title="Zoom in"
            onClick={() => zoom(1.25)}
          >
            <Plus />
          </button>
          <button
            aria-label="Fit graph"
            title="Fit graph"
            onClick={() => {
              const cy = ref.current
              if (cy) {
                cy.fit(undefined, 22)
                if (cy.zoom() > 1.22) {
                  cy.zoom(1.22)
                  cy.center()
                }
              }
            }}
          >
            <Scan />
          </button>
          <button
            aria-label="Download graph PNG"
            title="Download PNG"
            onClick={download}
          >
            <Download />
          </button>
          <button
            aria-label={large ? 'Exit expanded view' : 'Expand graph'}
            title={large ? 'Close' : 'Expand graph'}
            onClick={() => expand(!large)}
          >
            {large ? <Minimize /> : <Maximize />}
          </button>
        </div>
      </div>
    </div>
  )
}
