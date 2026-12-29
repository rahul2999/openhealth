import { mkdirSync, existsSync, readFileSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
const hp =
  'https://github.com/obophenotype/human-phenotype-ontology/releases/download/v2026-12-09/'
export const sources = {
  vocabulary: hp + 'hp.obo',
  annotations: hp + 'phenotype.hpoa',
  mappings:
    'https://github.com/monarch-initiative/mondo/releases/download/v2026-12-01/mondo-base.obo',
}
const hashes = {
  vocabulary:
    'af1b95a96840e915d9560005d736443c106d3fc6274f1e88b4536e8089ea53b4',
  annotations:
    'ea804e729c3560e095bfe88b475911006c4abc9150bd64eedb7a0cb0d84e9f74',
  mappings: '2242489b1e6c0e9a31fe2f93c435a540285306a74085ddf48f50bdff6128512d',
}
export async function release(key: keyof typeof sources) {
  const url = sources[key]
  const file = '.clinical-cache/' + url.split('/').pop()
  mkdirSync('.clinical-cache', { recursive: true })
  const cached = existsSync(file)
  let bytes: Buffer
  if (cached) bytes = readFileSync(file)
  else {
    console.log('Downloading pinned release', url)
    const response = await fetch(url, { signal: AbortSignal.timeout(120000) })
    if (!response.ok) throw Error(url + ' returned ' + response.status)
    bytes = Buffer.from(await response.arrayBuffer())
  }
  if (createHash('sha256').update(bytes).digest('hex') !== hashes[key])
    throw Error('Unexpected content for ' + file)
  if (!cached) writeFileSync(file, bytes)
  return bytes.toString('utf8')
}
