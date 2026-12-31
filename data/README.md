# Authoring the library

Each YAML file contains one mapping. Start with [hypothyroidism](diseases/endocrine/hypothyroidism.yaml) and follow its links to [fatigue](symptoms/fatigue.yaml), [TSH](tests/tsh.yaml) and the [NIDDK reference](references/hypo.yaml).

| Path inside data | Purpose |
| --- | --- |
| `diseases/<specialty>/<id>.yaml` | One condition and its relationships |
| `symptoms/<id>.yaml` | A symptom and its plain-language description |
| `tests/<id>.yaml` | A blood test and what it measures |
| `references/<key>.yaml` | A source title and HTTPS URL |
| [biomarkers](biomarkers/) | Measurements and linked test IDs |
| [clinical](clinical/) | Explicit mappings and pinned source identifiers for the [clinical importer](../docs/EVIDENCE.md) |
| [ontology](ontology/) | Pinned source for the separate disease directory |
| [risk factors](risk-factors/) | Reserved for a future collection |

## Record fields

| Field | Convention |
| --- | --- |
| `id` | Unique across conditions, symptoms, tests and biomarkers. Use lowercase letters, digits and single hyphens. Match the filename exactly. |
| `name` | Display name in the library |
| `aliases` | One or more distinct synonyms or abbreviations for search |
| `summary` | A brief, original explanation in everyday language |
| `review_status` | Only `draft` is currently accepted |
| `sources` | One or more distinct keys matching the filenames in [references](references/), without extensions |
| `order` | Optional nonnegative integer for preserving v1 collection order. Unspecified entries follow ordered entries. Ties follow sorted file paths. This field stays out of JSON. |

Conditions also require a display `category`, at least one symptom ID in `symptoms`, and a `tests` array. Use `tests: []` where no blood test association is supported. An optional `doid` must match an active Disease Ontology term. The specialty folder organizes files and can differ from the display category. Use one canonical path even if several specialties apply.

References contain only `title` and `url`. Reference keys have a separate namespace, so `references/tsh.yaml` and `tests/tsh.yaml` can coexist. The compiler expands source keys to objects and adds reverse disease links to symptoms and tests. Every symptom needs an authored condition. A standalone test can be included with a sourced biomarker. Never add a condition just to connect a test. Cite disease-specific sources for each direct test and keep links to measured findings separate.

See the [Zod schema](../schemas/library.ts), [file loader](../scripts/load.ts) and [relationship checks](../scripts/library.ts). Run `npm test` from the repository root before submitting changes.
