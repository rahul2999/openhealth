import { useEffect, useRef } from 'react'
import { X } from 'lucide-react'
import type { Catalog } from '../lib/library'
import type { ClinicalIndex } from '../lib/clinical'
import type { Network, Link } from '../lib/network'
import { verbs } from '../lib/network'
import type { DirectoryData } from './Directory'
import { Evidence, useEvidence } from './Clinical'
import type { Vertex } from '../lib/graph'

export type GraphData = {
  net: Network
  library: Catalog
  index: ClinicalIndex
  directory: DirectoryData
}
export function GraphProof({
  data,
  link,
  vertices,
  close,
}: {
  data: GraphData
  link: Link
  vertices: Vertex[]
  close: () => void
}) {
  const { net, directory, index, library } = data
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const el = ref.current!
    el.showModal()
    return () => el.close()
  }, [])
  const { relation, source, target } = link
  const from = vertices.find((v) => v.id === source)!
  const to = vertices.find((v) => v.id === target)!
  const doid = relation === 'finding' ? net.codes.get(source) : undefined
  const { file, failed } = useEvidence(doid)
  const entry = library.lookup.get(relation === 'assay' ? target : source)
  return (
    <dialog
      className="graph-proof"
      ref={ref}
      aria-labelledby="proof-title"
      onCancel={close}
      onClick={(e) => {
        if (e.target === e.currentTarget) close()
      }}
    >
      <div>
        <div className="title">
          <strong>Link details</strong>
          <button aria-label="Close details" onClick={close}>
            <X size={20} />
          </button>
        </div>
        <h2 id="proof-title">
          {from.name} <em>{verbs[relation]}</em> {to.name}
        </h2>
        {doid ? (
          <section className="clinical">
            <p>
              Coded using the Human Phenotype Ontology (2026-12-09). A report
              can describe an individual or a group.
            </p>
            {failed ? (
              <p role="alert">Unable to load the source file.</p>
            ) : file ? (
              <Evidence
                expanded
                term={directory.map.get(doid)!}
                hp={target}
                index={index}
                file={file}
              />
            ) : (
              <p role="status">Loading sources…</p>
            )}
            <a className="detail-link" href={'#directory/' + doid}>
              Disease record and mapping →
            </a>
          </section>
        ) : relation === 'hierarchy' ? (
          <a
            className="detail-link"
            href={directory.map.get(source)!.source}
            target="_blank"
            rel="noreferrer"
          >
            Disease Ontology · {source} ↗
          </a>
        ) : (
          <>
            <p>
              {relation === 'assay'
                ? 'This assay measures a quantity associated with the finding. That alone does not establish an indication for testing.'
                : relation === 'mapping'
                  ? 'OpenHealth maps this symptom to a specific HPO term for searching.'
                  : entry?.summary}
            </p>
            {(relation === 'assay' || relation === 'mapping') && (
              <a
                className="detail-link"
                href={
                  'https://github.com/rahul2999/openhealth/blob/main/data/clinical/' +
                  (relation === 'assay' ? 'measurements' : 'symptoms') +
                  '.yaml'
                }
                target="_blank"
                rel="noreferrer"
              >
                OpenHealth mapping ↗
              </a>
            )}
            {entry?.sources.map((s) => (
              <a
                key={s.url}
                className="detail-link"
                href={s.url}
                target="_blank"
                rel="noreferrer"
              >
                {s.title} ↗
              </a>
            ))}
          </>
        )}
      </div>
    </dialog>
  )
}
