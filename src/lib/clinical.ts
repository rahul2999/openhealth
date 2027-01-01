export type Study = {
  file?: string
  phrase?: string
  line: number
  disease: string
  reference: string
  evidence: string
  frequency: string
  onset: string
  sex: string
  modifier: string
}
export type ClinicalRecord = {
  mondo?: string
  crossReference?: string
  profile?: string
  symptoms: string[]
  tests: string[]
  findings: string[]
  measurements: string[]
}
export type ClinicalIndex = {
  attribution: string
  notice: string
  counts: Record<string, number>
  records: Record<string, ClinicalRecord>
  labels: Record<string, string>
  assays: Record<string, string>
  symptomMap: Record<string, string>
  sources: Record<string, string>
}
export type StudyFile = {
  attribution: string
  records: Record<string, Record<string, Study[]>>
}
export function evidencePath(id: string) {
  return 'clinical/evidence/' + id.split(':')[1].slice(-2).padStart(2, '0')
}
export function citation(ref: string) {
  if (/^NCIT:C\d+$/.test(ref))
    return (
      'https://evsexplore.semantics.cancer.gov/evsexplore/concept/ncit/' +
      ref.slice(5)
    )
  if (/^MESH:D\d+$/.test(ref))
    return 'https://meshb.nlm.nih.gov/record/ui?ui=' + ref.slice(5)
  if (/^MONDO:\d{7}$/.test(ref)) return 'https://monarchinitiative.org/' + ref
  const [kind, n] = ref.split(':')
  if (!/^\d+$/.test(n)) return
  if (kind === 'DOID') return 'https://disease-ontology.org/term/' + ref + '/'
  if (kind === 'PMID') return 'https://pubmed.ncbi.nlm.nih.gov/' + n + '/'
  if (kind === 'ORPHA') return 'https://www.orpha.net/en/disease/detail/' + n
  if (kind === 'OMIM') return 'https://omim.org/entry/' + n
}

export function matchAll(
  record: ClinicalRecord,
  ids: string[],
  index: ClinicalIndex,
) {
  return (
    ids.length > 0 &&
    ids.every((id) =>
      id.startsWith('HP:')
        ? record.findings.includes(id)
        : record.symptoms.includes(id) ||
          record.findings.some((h) => index.symptomMap[h] === id),
    )
  )
}
