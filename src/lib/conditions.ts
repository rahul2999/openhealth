import type { LibraryData } from '../../scripts/library.ts'
import type { Ontology } from './ontology.ts'

export function conditions(
  profiles: LibraryData['diseases'],
  ontology: Ontology,
) {
  const authored = new Map(profiles.map((d) => [d.id, d]))
  const rows = ontology.terms
    .filter((t) => t.id !== 'DOID:4')
    .map((t) => {
      const profile = t.profile ? authored.get(t.profile) : undefined
      const name = profile?.name ?? t.name
      const aliases = [
        ...new Set([...(profile?.aliases ?? []), t.name, ...t.aliases]),
      ].filter((s) => s !== name)
      return {
        id: profile?.id ?? t.id,
        doid: t.id,
        name,
        aliases,
        profile: profile?.id,
        review_status: 'unreviewed' as const,
        summary: profile?.summary ?? t.definition?.replaceAll('_', ' '),
        sources: [
          ...(profile?.sources ?? []),
          { title: 'Disease Ontology · ' + t.id, url: t.source },
        ],
        symptoms: profile?.symptoms ?? [],
        tests: profile?.tests ?? [],
      }
    })
  const extra = profiles
    .filter((d) => !d.doid)
    .map((d) => ({ ...d, profile: d.id, review_status: 'unreviewed' as const }))
  return [...rows, ...extra].sort((a, b) => a.name.localeCompare(b.name, 'en'))
}
