export type Term = {
  id: string
  name: string
  aliases: string[]
  definition?: string
  citations: string[]
  parents: string[]
  children: string[]
  source: string
  profile?: string
  omim?: string[]
}

export type Ontology = {
  release: string
  license: string
  upstream: string
  count: number
  defined: number
  terms: Term[]
}
