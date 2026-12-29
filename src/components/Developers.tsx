import { useState } from 'react'
import { Copy, Download } from 'lucide-react'
import { type Catalog, groups, labels, path } from '../lib/library'
import { Button } from './ui/button'

export function Developers({
  library,
  termCount,
}: {
  library: Catalog
  termCount: number
}) {
  const [copied, copy] = useState('')
  const [sample, setSample] = useState('diseases/type-2-diabetes')
  const examples = [
    'index',
    'conditions',
    'clinical/index',
    'clinical/evidence/23',
    'diseases/type-2-diabetes',
    'symptoms/fatigue',
    'tests/cmp',
    'biomarkers/creatinine',
    'by-symptom/fever',
    'by-test/cbc',
  ]
  const address = (key: string) => new URL(path(key), window.location.href).href
  const snippet = `const response = await fetch('${address(sample)}')
if (!response.ok) throw Error(String(response.status))
const data = await response.json()
console.log(data)`
  async function copyText(key: string, value: string) {
    try {
      await navigator.clipboard.writeText(value)
      copy(key)
    } catch {
      copy('blocked')
    }
    setTimeout(() => copy(''), 2000)
  }
  return (
    <section id="developers">
      <div className="hero compact">
        <h1>Developers</h1>
        <p>
          Read the static JSON API or download a collection. No API key
          required.
        </p>
      </div>
      <div className="dev-grid">
        <section className="panel">
          <h2>Collections</h2>
          <div id="paths">
            <div className="resource">
              <a href={path('conditions')} target="_blank" rel="noopener">
                <div>
                  All conditions
                  <small>
                    {(
                      termCount +
                      library.data.diseases.filter((d) => !d.doid).length
                    ).toLocaleString('en-US')}{' '}
                    entries
                  </small>
                </div>
              </a>
              <a
                download
                href={path('conditions')}
                aria-label="Download all conditions"
              >
                <Download size={18} />
              </a>
            </div>
            {[...groups, 'ontology' as const].map((key) => (
              <div className="resource" key={key}>
                <a href={path(key)} target="_blank" rel="noopener">
                  <div>
                    {key === 'ontology'
                      ? 'Disease directory'
                      : key === 'diseases'
                        ? 'Authored profiles'
                        : labels[key]}
                    <small>
                      {(key === 'ontology'
                        ? termCount
                        : library.data[key].length
                      ).toLocaleString('en-US')}{' '}
                      {key === 'ontology' ? 'terms + root' : 'records'}
                    </small>
                  </div>
                </a>
                <a download href={path(key)} aria-label={'Download ' + key}>
                  <Download size={18} />
                </a>
              </div>
            ))}
          </div>
          <div className="links">
            <a href={path('clinical/index')} download>
              Clinical coverage JSON ↓
            </a>
            <a href={path('index')} target="_blank" rel="noopener">
              API manifest ↗
            </a>
            <a href="https://github.com/rahul2999/openhealth/blob/main/docs/API.md">
              API guide ↗
            </a>
          </div>
        </section>
        <section className="panel">
          <h2>Try an endpoint</h2>
          <label htmlFor="endpoint">Choose a GET request</label>
          <select
            id="endpoint"
            value={sample}
            onChange={(e) => setSample(e.target.value)}
          >
            {examples.map((key) => (
              <option key={key} value={key}>
                {path(key)}
              </option>
            ))}
          </select>
          <pre>
            <code>{snippet}</code>
          </pre>
          <div className="links">
            <Button onClick={() => copyText('code', snippet)}>
              <Copy />
              {copied === 'code' ? 'Copied' : 'Copy code'}
            </Button>
            <Button
              variant="outline"
              onClick={() => copyText('url', address(sample))}
            >
              {copied === 'url' ? 'Copied' : 'Copy URL'}
            </Button>
            <a href={path(sample)} target="_blank" rel="noopener">
              Open JSON ↗
            </a>
          </div>
          {copied === 'blocked' && (
            <p>Clipboard unavailable. Select the code above to copy it.</p>
          )}
          <p>
            Lookups return IDs. Resolve them in the corresponding collection.
            Use clinical/index.json for directory coverage. Source reports and
            measurement links are separate from disease-specific test
            references.
          </p>
        </section>
      </div>
    </section>
  )
}
