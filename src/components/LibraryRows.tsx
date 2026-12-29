import { useLayoutEffect, useRef, useState } from 'react'
import { Activity, ChevronRight } from 'lucide-react'
import { Icon } from './Icon'
import type { Entry } from '../lib/library'
import type { ClinicalIndex } from '../lib/clinical'

export type Row = {
  id: string
  name: string
  group: Entry['group']
  item?: Entry
  doid?: string
  keys: string[]
}
const height = 94
export function LibraryRows({
  rows,
  active,
  index,
  detail,
}: {
  rows: Row[]
  active?: Row
  index?: ClinicalIndex
  detail: boolean
}) {
  const list = useRef<HTMLDivElement>(null)
  const [start, scroll] = useState(0)
  useLayoutEffect(() => {
    if (!list.current) return
    list.current.scrollTop = 0
    scroll(0)
  }, [rows])
  useLayoutEffect(() => {
    const el = list.current
    if (!el || !active || !detail) return
    const y = rows.indexOf(active) * height
    if (
      y >= 0 &&
      (y < el.scrollTop || y + height > el.scrollTop + el.clientHeight)
    ) {
      el.scrollTop = Math.max(0, y - 2 * height)
      scroll(Math.max(0, Math.floor(el.scrollTop / height) - 5))
    }
  }, [active, detail, rows])
  return (
    <div
      id="list"
      role="list"
      aria-label="Library results"
      tabIndex={0}
      ref={list}
      onScroll={(e) =>
        scroll(Math.max(0, Math.floor(e.currentTarget.scrollTop / height) - 5))
      }
    >
      <div style={{ height: rows.length * height, position: 'relative' }}>
        {rows.slice(start, start + 22).map((row, i) => {
          const r = row.doid ? index?.records[row.doid] : undefined
          const item = row.item
          const label =
            item?.group === 'diseases'
              ? item.category + ' · Profile'
              : item?.group === 'biomarkers'
                ? 'Biomarker'
                : item?.group === 'tests'
                  ? item.aliases[0]
                  : item
                    ? 'Symptom'
                    : row.doid +
                      (r?.findings.length
                        ? ' · ' + r.findings.length + ' findings'
                        : ' · Unreviewed')
          return (
            <div
              key={row.id}
              role="listitem"
              aria-setsize={rows.length}
              aria-posinset={start + i + 1}
              style={{
                position: 'absolute',
                top: (start + i) * height,
                width: '100%',
              }}
            >
              <a
                className="row"
                href={'#' + row.group + '/' + row.id}
                aria-current={row === active}
                title={row.name}
              >
                {item ? (
                  <Icon item={item} />
                ) : (
                  <span className="icon">
                    <Activity />
                  </span>
                )}
                <div>
                  <span className="row-name">{row.name}</span>
                  <small>{label}</small>
                </div>
                <ChevronRight size={17} />
              </a>
            </div>
          )
        })}
      </div>
    </div>
  )
}
