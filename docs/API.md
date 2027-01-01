# OpenHealth JSON API

[Manifest](https://rahul2999.github.io/openhealth/api/v1/index.json) · [Interactive examples](https://rahul2999.github.io/openhealth/#api) · [Medical limitations](DISCLAIMER.md)

Use HTTP GET under `https://rahul2999.github.io/openhealth/api/v1/`. The four profile collections are [committed in Git](../public/api/v1). Build with `npm run generate` to also reproduce the directory from its [pinned snapshot](../data/ontology/) and the [clinical index](EVIDENCE.md).

| File | Contents |
| --- | --- |
| `index.json` | Version, notice, paths and counts |
| `conditions.json` | The full merged Library as a `records` array, plus clinical metadata and a notice |
| `diseases.json`, `symptoms.json`, `tests.json`, `biomarkers.json` | Arrays of complete entries |
| `diseases/hypothyroidism.json` | Condition with symptom IDs, test IDs (possibly empty) and an optional DOID |
| `symptoms/fatigue.json`, `tests/tsh.json` | Individual records with linked disease IDs |
| `biomarkers/creatinine.json` | Measurement with linked tests. Test records include the reverse `biomarkers` links. |
| `clinical/index.json`, `clinical/evidence/23.json` | Clinical coverage, reported features and source evidence by DOID |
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

## Read the full Library

[conditions.json](https://rahul2999.github.io/openhealth/api/v1/conditions.json) contains 12,481 unreviewed entries, including the 157 authored profiles. The older `diseases.json` endpoint remains the authored collection. For each linked profile the slug is the stable ID and `doid` gives its Disease Ontology identifier. Other directory entries use the full DOID as the ID. Two standalone profiles omit `doid`. The root is excluded.

Each entry includes names, aliases, sources and `review_status: "unreviewed"`. A summary may be absent. The `symptoms` and `tests` arrays come from authored profiles. Resolve `findings` and `measurements` through the clinical index and evidence files below. A measurement does not establish a disease-specific indication.

```js
const { records } = await read('conditions')
const entry = records.find(row => row.doid === 'DOID:0051081')
console.log(entry.name, entry.review_status, entry.sources, entry.findings)
```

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

The current example returns Graves disease, hyperthyroidism, type 1 diabetes and type 2 diabetes. Tests remain grouped by condition. Every entry is a draft. Show the manifest's `notice` alongside results, including empty results. Record identifiers and fields are described in the [data guide](../data/README.md).

## Inspect clinical coverage and evidence

Use `clinical/index.json` for the directory. Profile reverse lookups include only authored links. Read the [methods and limitations](EVIDENCE.md) before displaying results.

- `records[doid]` always exists for a non-root term. `symptoms` and `tests` are authored IDs. When present, resolve `profile` in `diseases/{profile}.json` for the profile's sources.
- `findings` holds HPO identifiers. Resolve them with `labels`. `symptomMap` maps some features to plain-language IDs. `assays[hp]` links a finding to a test. The deduplicated test IDs in `measurements` describe this indirect relationship only. Resolve test references in `tests/{id}.json`.
- Evidence files use the final two digits of the DOID, padded on the left with zero. Each feature has an array of reports. For `PCS` or `TAS`, `line` indexes the pinned `sources.annotations` file starting at one. For `DISMECH`, it gives the one-based phenotype position in `file` from the pinned AI-curated release. The reference is a PMID. For `DO`, it indexes the parsed symptom phrases in the Disease Ontology definition starting at one. For `DO_DEFINITION`, it gives the one-based character offset of the selected phrase in the lowercased definition, counted in JavaScript string units. Both Disease Ontology codes include the normalized `phrase` and a DOID reference. A `TAS` reference beginning with `OMIM:` is a traceable HPO author statement citing a catalog entry. Display its provenance separately from study references. Preserve the evidence code, source disease ID, reference IDs, frequency, onset, sex and modifier. Multiple reference IDs use a semicolon delimiter.
- For `MONDO_DEFINITION` and `MONDO_FEATURE`, `line` is the one-based line in the pinned Mondo file at `sources.mappings`. The first reference is the exact Mondo disease identifier. Definition evidence also has a matched `phrase` and may include additional definition references such as `NCIT:`, `MESH:`, `PMID:` and `ORPHA:`. Feature evidence points to a structured relationship. Keep these unreviewed observations separate from authored test links.
- `counts.withHpo` counts terms with HPO annotations. `withAuthorStatements` is the subset with selected OMIM-referenced HPO author statements. `withReportedFeatures` includes supplemental imports. `withMondoFindings`, `withDismech` and `withDefinitionFeatures` can overlap. `withFindings` also includes authored symptoms. Count each term once when combining sources.
- Show the notice and attribution. Missing records in evidence files and empty arrays indicate data gaps. `ontology.json` may include raw `omim` cross-references, which do not by themselves establish clinical associations.

Run this after defining `read` above.

```js
const index = await read('clinical/index')
const id = 'DOID:11723'
const record = index.records[id]
const suffix = id.split(':')[1].slice(-2).padStart(2, '0')
const evidence = record.findings.length
  ? (await read('clinical/evidence/' + suffix)).records[id]
  : {}
console.log(index.notice, index.attribution, record.tests)
for (const hp of record.findings) {
  console.log(index.labels[hp], evidence[hp], index.assays[hp])
}
```

To reproduce the explorer's directory matches, use [matchAll](../src/lib/clinical.ts). It requires every selected ID. An HPO ID matches the exact feature. A plain-language ID matches a profile symptom or an explicit feature mapping. The explorer lists authored matches separately and suppresses duplicates.
