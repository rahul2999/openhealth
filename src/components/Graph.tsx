import { useMemo, useState } from 'react'
import {
  ArrowRight,
  BookOpen,
  ChevronRight,
  Network as NetworkIcon,
  Search,
} from 'lucide-react'
import { type Catalog, href } from '../lib/library'
import { type Kind, type Vertex, termGraph } from '../lib/graph'
import { network, type Link, type Scene, edgeLabel } from '../lib/network'
import { useDirectory } from './Directory'
import { useClinical, Attribution } from './Clinical'
import { GraphCanvas, style } from './GraphCanvas'
import { GraphProof, type GraphData } from './GraphProof'

const route = (id: string) =>
  '#graph/' + (id.startsWith('DOID:') ? 'links/' : '') + id
const formats = (n: number) => n.toLocaleString('en-US')
const modes = ['Explore', 'Compare', 'Find a path', 'Hierarchy'] as const
const descriptions = [
  'Follow symptoms, blood tests and reported findings to their sources.',
  'Compare shared and distinct links across two conditions.',
  'Trace one shortest chain of recorded links. A path cannot establish cause or likelihood.',
  'Explore broader and narrower Disease Ontology terms.',
]

function Picker({
  label,
  value,
  options,
  url,
}: {
  label: string
  value: string
  options: (text: string) => Vertex[]
  url: (id: string) => string
}) {
  const [q, set] = useState('')
  const choices = q.trim() ? options(q) : []
  return (
    <div
      className="graph-picker"
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) set('')
      }}
    >
      <label className="search">
        <Search size={17} />
        <input
          aria-label={label}
          type="search"
          value={q}
          placeholder={value}
          onChange={(e) => set(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Escape') set('')
            if (e.key === 'Enter' && choices.length) {
              location.hash = url(choices[0].id)
              set('')
            }
          }}
        />
      </label>
      {q.trim() && (
        <div className="graph-results">
          {choices.length
            ? choices.map((v) => (
                <a key={v.id} href={url(v.id)} onClick={() => set('')}>
                  {v.name}
                  <small>{style[v.kind][0]}</small>
                </a>
              ))
            : 'No matching records.'}
        </div>
      )}
    </div>
  )
}

function makeView(
  data: GraphData,
  mode: number,
  a: string,
  b: string,
  section: 'shared' | 'left' | 'right',
  kind: Kind | 'all',
  offset: number,
  extend: boolean,
  match: string,
) {
  const { net, directory } = data
  const hierarchy = mode === 3
  const term = hierarchy ? directory.map.get(a) : undefined
  const tree = term ? termGraph(directory.map, term) : undefined
  const first = tree?.center ?? net.get(a)
  const second = net.get(b)
  if (
    !first ||
    (hierarchy && !tree) ||
    ((mode === 1 || mode === 2) && (!second || a === b))
  )
    return
  if (mode === 1 && (first.kind !== 'diseases' || second.kind !== 'diseases'))
    return
  const comparison = mode === 1 ? net.compare(a, b) : undefined
  const path = mode === 2 ? net.path(a, b) : undefined
  const all =
    path ?? comparison?.[section] ?? tree?.neighbors ?? net.neighbors(a)
  const choices = all.filter((v) =>
    (v.name + ' ' + v.id).toLowerCase().includes(match.toLowerCase().trim()),
  )
  const filtered = choices.filter((v) => kind === 'all' || v.kind === kind)
  const size = comparison && section === 'shared' ? 4 : 8
  const visible = path ?? filtered.slice(offset, offset + size)
  const center = comparison && section === 'right' ? second : first
  const shared = !!comparison && section === 'shared'
  let scene: Scene
  if (tree)
    scene = {
      vertices: [first, ...visible],
      hubs: [a],
      edges: visible.map((v) => ({
        source: v.kind === 'parents' ? a : v.id,
        target: v.kind === 'parents' ? v.id : a,
        relation: 'hierarchy',
      })),
    }
  else if (path)
    scene = {
      vertices: path,
      hubs: [a, b],
      edges: path.slice(1).map((v, i) => net.edge(path[i].id, v.id)),
    }
  else
    scene = net.scene(
      shared ? [a, b] : [center.id],
      visible,
      extend && !comparison,
    )
  return {
    center,
    term,
    first,
    second,
    scene,
    visible,
    comparison,
    path,
    all,
    filtered,
    size,
    shared,
  }
}

function View({ id, data }: { id: string; data: GraphData }) {
  const { net, directory, library } = data
  const [part, x, y] = id.split('/')
  const mode =
    part === 'compare'
      ? 1
      : part === 'path'
        ? 2
        : part.startsWith('DOID:')
          ? 3
          : 0
  const hierarchy = mode === 3
  const a = hierarchy
    ? part
    : net.resolve(
        (mode === 0 && part !== 'links' ? part : x) ?? 'type-2-diabetes',
      )
  const b = net.resolve(
    y ?? (mode === 1 ? 'hyperthyroidism' : 'glycated-hemoglobin'),
  )
  const [kind, filter] = useState<Kind | 'all'>('all')
  const [section, choose] = useState<'shared' | 'left' | 'right'>('shared')
  const [offset, page] = useState(0)
  const [extend, expand] = useState(true)
  const [highlight, hover] = useState<string>()
  const [proof, inspect] = useState<Link>()
  const [match, refine] = useState('')
  const view = useMemo(
    () => makeView(data, mode, a, b, section, kind, offset, extend, match),
    [data, mode, a, b, section, kind, offset, extend, match],
  )
  if (!view)
    return (
      <a href="#graph">
        Unknown or duplicate selection. Open the default graph →
      </a>
    )
  const {
    scene,
    center,
    term,
    first,
    second,
    visible,
    comparison,
    path,
    all,
    filtered,
    size,
    shared,
  } = view
  const item = library.lookup.get(center.id)
  const code = net.codes.get(center.id)
  const record = term ?? (code ? directory.map.get(code) : undefined)
  const clinical = hierarchy ? net.resolve(a) : a
  const anchor =
    net.get(clinical)?.kind === 'diseases' ? clinical : 'type-2-diabetes'
  const other =
    anchor === 'hyperthyroidism' ? 'type-2-diabetes' : 'hyperthyroidism'
  const pair = (left: string, right: string) =>
    '#graph/' + part + '/' + left + '/' + right
  const links = [
    hierarchy && a === 'DOID:4' ? '#graph' : route(clinical),
    '#graph/compare/' + anchor + '/' + other,
    comparison
      ? '#graph/path/' + a + '/' + b
      : '#graph/path/' +
        (clinical === 'DOID:4' ? 'type-2-diabetes' : clinical) +
        '/' +
        (clinical === 'glycated-hemoglobin'
          ? 'fatigue'
          : 'glycated-hemoglobin'),
    '#graph/' + (term?.id ?? code ?? 'DOID:9352'),
  ]
  const visit = (key: string) => (hierarchy ? '#graph/' + key : route(key))
  const search = (q: string) =>
    hierarchy
      ? directory
          .find(q)
          .slice(0, 12)
          .map((t) => ({ id: t.id, name: t.name, kind: 'term' as const }))
      : net.search(q, !!comparison)
  const groups = [...new Set(all.map((v) => v.kind))]
  const context = scene.vertices.slice(1 + visible.length)
  const moreLabs =
    !mode &&
    (context.length > 0 ||
      (!extend &&
        net.scene([a], visible, true).vertices.length > visible.length + 1))
  function reset() {
    page(0)
    filter('all')
    refine('')
    hover(undefined)
  }
  const hasEdges = !!scene.edges.length
  const open = (v: Vertex) => {
    location.hash = visit(v.id)
  }
  const isFinding = scene.vertices.some((v) => v.kind === 'features')
  const side = section === 'right' ? 'B' : 'A'
  const relatedEdges =
    !path && !shared
      ? scene.edges.filter(
          (e) => e.source !== center.id && e.target !== center.id,
        )
      : []
  const describe = (v: Vertex) =>
    v.kind === 'features'
      ? v.id
      : v.kind === 'diseases'
        ? net.codes.get(v.id)
        : undefined
  const trace = (e: Link, label: string) => (
    <button
      className="trace"
      key={e.source + '~' + e.target}
      onClick={() => inspect(e)}
      aria-label={'Inspect ' + label}
      title={'Inspect ' + label}
    >
      <BookOpen size={15} />
      {shared ? (e.source === a ? 'A' : 'B') : null}
    </button>
  )
  return (
    <section id="graph">
      <div className="title graph-heading">
        <div>
          <h1>Knowledge graph</h1>
          <p>{descriptions[mode]}</p>
        </div>
        <div className="modes">
          {modes.map((label, i) => (
            <a
              key={label}
              aria-current={mode === i}
              href={mode === i ? '#graph/' + id : links[i]}
            >
              {label}
            </a>
          ))}
        </div>
      </div>
      <div className="graph-queries">
        <Picker
          label="Search graph"
          value={
            comparison || path
              ? 'A · ' + first.name
              : hierarchy
                ? 'Find a disease or DOID…'
                : 'Search conditions, symptoms, tests or HPO features…'
          }
          options={(q) =>
            search(q).filter((v) => !(comparison || path) || v.id !== b)
          }
          url={(id) => (comparison || path ? pair(id, b) : visit(id))}
        />
        {comparison || path ? (
          <>
            <ArrowRight size={18} />
            <Picker
              label="Search second record"
              value={'B · ' + second.name}
              options={(q) => search(q).filter((v) => v.id !== a)}
              url={(id) => pair(a, id)}
            />
          </>
        ) : (
          <div className="examples">
            <span>Try</span>
            {(hierarchy
              ? ['DOID:4', 'DOID:11723', 'DOID:9352']
              : ['type-2-diabetes', 'duchenne-muscular-dystrophy', 'ferritin']
            ).map((id) => (
              <a key={id} href={visit(id)}>
                {hierarchy ? directory.map.get(id)?.name : net.get(id).name}
              </a>
            ))}
          </div>
        )}
      </div>
      {comparison && (
        <div className="compare-tabs">
          {(['shared', 'left', 'right'] as const).map((k) => (
            <button
              key={k}
              aria-pressed={section === k}
              onClick={() => {
                choose(k)
                reset()
              }}
            >
              {k === 'shared' ? 'Shared' : k === 'left' ? 'A only' : 'B only'}{' '}
              <b>{formats(comparison[k].length)}</b>
            </button>
          ))}
        </div>
      )}
      <div className="graph-layout">
        <div className="panel stage">
          {path ? (
            <div className="filters">
              <strong>
                {path.length
                  ? path.length -
                    1 +
                    (path.length === 2
                      ? ' link in this path'
                      : ' links in this path')
                  : 'No path in the current data'}
              </strong>
            </div>
          ) : (
            <div className="filters">
              {(['all', ...groups] as const).map((k) => (
                <button
                  key={k}
                  aria-pressed={k === kind}
                  onClick={() => {
                    filter(k)
                    page(0)
                    hover(undefined)
                  }}
                >
                  {k === 'all' ? (
                    'All links'
                  ) : (
                    <>
                      <i style={{ background: style[k][1] }} />
                      {style[k][0]}
                    </>
                  )}
                </button>
              ))}
              {moreLabs && (
                <label>
                  <input
                    type="checkbox"
                    checked={extend}
                    onChange={(e) => expand(e.target.checked)}
                  />
                  Show measurements
                </label>
              )}
            </div>
          )}
          {hasEdges ? (
            <GraphCanvas
              scene={scene}
              layout={path ? 'path' : shared ? 'shared' : 'network'}
              visit={open}
              inspect={inspect}
              highlight={highlight}
            />
          ) : (
            <div className="empty-graph">
              <NetworkIcon size={40} />
              <h3>
                {match
                  ? 'No matching links'
                  : path
                    ? 'No connecting path'
                    : comparison
                      ? 'No links in this group'
                      : 'No clinical links recorded'}
              </h3>
              <p>
                {match
                  ? 'Try another keyword.'
                  : 'Missing links reflect gaps in the library.'}
              </p>
              {code && (
                <a className="detail-link" href={'#graph/' + code}>
                  Explore the disease hierarchy →
                </a>
              )}
            </div>
          )}
          {hasEdges && (
            <div className="graph-note">
              <div className="graph-key">
                {[...new Set(scene.vertices.map((v) => v.kind))].map((k) => (
                  <span key={k}>
                    <i style={{ background: style[k][1] }} />
                    {style[k][0]}
                  </span>
                ))}
              </div>
              {scene.edges.some(
                (e) => e.relation === 'assay' || e.relation === 'mapping',
              ) && (
                <strong>
                  Dashed lines indicate a measurement or symptom mapping.{' '}
                </strong>
              )}
              Select a node to explore it or a line to see the source. Drag
              nodes to rearrange.
            </div>
          )}
        </div>
        <aside className="panel">
          {comparison || path ? (
            <>
              <small>
                {comparison ? 'Condition comparison' : 'Connection path'}
              </small>
              <h2 className="pair-title">
                <a href={route(a)}>A · {first.name}</a>
                <a href={route(b)}>B · {second.name}</a>
              </h2>
              <p>
                {path
                  ? 'One shortest route through the library. Common features can connect unrelated conditions.'
                  : shared
                    ? 'Both records list these exact links. A shared finding does not indicate equal likelihood.'
                    : 'These links appear only in record ' +
                      side +
                      ' in this dataset. Missing data cannot exclude a feature.'}
              </p>
            </>
          ) : (
            <>
              <span className="badge">
                <NetworkIcon size={15} />
                {style[center.kind][0]} {describe(center)}
              </span>
              <h2>{center.name}</h2>
              <p>
                {item?.summary ??
                  record?.definition?.replaceAll('_', ' ') ??
                  (center.kind === 'features'
                    ? 'A reported HPO feature. Use the book icons to inspect the underlying evidence.'
                    : 'No description in this release.')}
              </p>
              <a
                className="detail-link"
                href={
                  item
                    ? href(item)
                    : record
                      ? '#directory/' + record.id
                      : 'https://monarchinitiative.org/' + center.id
                }
              >
                Record and sources →
              </a>
              {code && (
                <a className="detail-link" href={links[1]}>
                  Compare with another condition →
                </a>
              )}
            </>
          )}
          <div className="block">
            <div className="title">
              <h3>
                {path
                  ? 'Steps'
                  : (shared ? 'Shared links' : 'Connections') +
                    ' (' +
                    formats(filtered.length) +
                    ')'}
              </h3>
              {!path && filtered.length > size && (
                <div className="pager">
                  <button
                    disabled={!offset}
                    onClick={() => {
                      hover(undefined)
                      page(offset - size)
                    }}
                  >
                    Previous
                  </button>
                  <button
                    disabled={offset + size >= filtered.length}
                    onClick={() => {
                      hover(undefined)
                      page(offset + size)
                    }}
                  >
                    Next
                  </button>
                </div>
              )}
            </div>
            {!path && all.length > size && (
              <label className="search">
                <Search size={14} />
                <input
                  type="search"
                  aria-label="Filter connections"
                  placeholder="Filter connections…"
                  value={match}
                  onChange={(e) => {
                    refine(e.target.value)
                    page(0)
                  }}
                />
              </label>
            )}
            {!path && filtered.length > size && (
              <small>
                Showing {offset + 1}–{offset + visible.length} of{' '}
                {formats(filtered.length)}
              </small>
            )}
            <div className="connections" key={kind + section + offset + match}>
              {visible.map((v, i) => {
                const edges = path
                  ? i
                    ? [scene.edges[i - 1]]
                    : []
                  : scene.edges.filter(
                      (e) =>
                        [e.source, e.target].includes(v.id) &&
                        (shared || [e.source, e.target].includes(center.id)),
                    )
                const label = path
                  ? i
                    ? edgeLabel(edges[0], path[i - 1].id)
                    : 'Start'
                  : style[v.kind][0]
                return (
                  <div
                    key={v.id}
                    className="connection"
                    onMouseEnter={() => hover(v.id)}
                    onMouseLeave={() => hover(undefined)}
                    onFocus={() => hover(v.id)}
                    onBlur={() => hover(undefined)}
                  >
                    <a href={visit(v.id)}>
                      <i style={{ background: style[v.kind][1] }} />
                      <div>
                        <small>{label}</small>
                        {v.name}
                      </div>
                      <ChevronRight size={13} />
                    </a>
                    {edges.map((e) =>
                      trace(
                        e,
                        v.name +
                          (shared
                            ? e.source === a
                              ? ' for A'
                              : ' for B'
                            : ''),
                      ),
                    )}
                  </div>
                )
              })}
            </div>
            {!!relatedEdges.length && (
              <section className="other-edges">
                <h3>Links between records</h3>
                {relatedEdges.map((e) => (
                  <div className="connection" key={e.source + '~' + e.target}>
                    <div>
                      <a href={visit(e.source)}>{net.get(e.source).name}</a>
                      <small>{edgeLabel(e, e.source)}</small>
                      <a href={visit(e.target)}>{net.get(e.target).name}</a>
                    </div>
                    {trace(
                      e,
                      net.get(e.source).name + ' and ' + net.get(e.target).name,
                    )}
                  </div>
                ))}
              </section>
            )}
          </div>
        </aside>
      </div>
      {isFinding && <Attribution />}
      {proof && (
        <GraphProof
          data={data}
          vertices={scene.vertices}
          link={proof}
          close={() => inspect(undefined)}
        />
      )}
    </section>
  )
}

export default function Graph({
  library,
  id,
}: {
  library: Catalog
  id: string
}) {
  const { value: directory, error } = useDirectory()
  const { data: index, error: failed } = useClinical()
  const data = useMemo(
    () =>
      directory && index
        ? {
            net: network(library, directory.data, index),
            library,
            directory,
            index,
          }
        : undefined,
    [directory, index, library],
  )
  if (!data)
    return (
      <p role="status">
        {error || failed
          ? 'Graph data unavailable. Reload to retry.'
          : 'Loading the knowledge graph…'}
      </p>
    )
  return <View key={id} id={id} data={data} />
}
