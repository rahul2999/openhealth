# OpenHealth JSON API

[Manifest](https://rahul2999.github.io/openhealth/api/v1/index.json) · [Interactive examples](https://rahul2999.github.io/openhealth/#api) · [Medical limitations](DISCLAIMER.md)

Use HTTP GET under `https://rahul2999.github.io/openhealth/api/v1/`. The four profile collections are [committed in Git](../public/api/v1). Build with `npm run generate` to also reproduce the directory from its [pinned snapshot](../data/ontology/).

| File | Contents |
| --- | --- |
| `index.json` | Version, notice, paths and counts |
| `diseases.json`, `symptoms.json`, `tests.json`, `biomarkers.json` | Arrays of complete entries |
| `diseases/hypothyroidism.json` | Condition with symptom IDs, test IDs (possibly empty) and an optional DOID |
| `symptoms/fatigue.json`, `tests/tsh.json` | Individual records with linked disease IDs |
| `biomarkers/creatinine.json` | Measurement with linked tests. Test records include the reverse `biomarkers` links. |
| `ontology.json` | Source release, attribution, counts and an array of terms with aliases, parents, children, source URL, original citations and optional definition and profile ID |
| `by-symptom/fatigue.json`, `by-test/tsh.json` | Reverse lookups with ID, notice and disease IDs |

```js
const base = 'https://rahul2999.github.io/openhealth/api/v1/'
const read = async path => {
  const response = await fetch(base + path + '.json')
  if (!response.ok) throw Error(String(response.status))
  return response.json()
}
const { diseases, notice } = await read('by-symptom/fatigue')
const entries = await Promise.all(diseases.map(id => read('diseases/' + id)))
console.log(notice, entries.map(entry => entry.name))
```

YAML IDs are stable lowercase slugs. Directory IDs preserve the DOID prefix and leading zeros. The root DOID:4 is present for traversal and excluded from counts. Lookups contain no ranking. Combine lists client-side. There are no query parameters or write endpoints.

## Find conditions that list multiple symptoms

This example uses the same intersection rule as the [symptom explorer](https://rahul2999.github.io/openhealth/#explorer). Run it after defining `read` above.

```js
const selected = ['fatigue', 'increased-appetite']
const conditions = await read('diseases')
const tests = await read('tests')
const shared = conditions.filter(condition =>
  selected.length > 0 && selected.every(id => condition.symptoms.includes(id))
)
for (const condition of shared) {
  console.log(condition.name, tests.filter(test => condition.tests.includes(test.id)))
}
```

The current example returns hyperthyroidism and type 2 diabetes. Tests remain grouped by condition. Every entry is a draft. Show the manifest's `notice` alongside results, including empty results. Record identifiers and fields are described in the [data guide](../data/README.md).
