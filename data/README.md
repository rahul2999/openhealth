# Authoring the library

Each YAML file contains one mapping. Start with [hypothyroidism](diseases/endocrine/hypothyroidism.yaml) and follow its links to [fatigue](symptoms/fatigue.yaml), [TSH](tests/tsh.yaml) and the [NIDDK reference](references/hypo.yaml).

| Path inside data | Purpose |
| --- | --- |
| `diseases/<specialty>/<id>.yaml` | One condition and its relationships |
| `symptoms/<id>.yaml` | A symptom and its plain-language description |
| `tests/<id>.yaml` | A blood test and what it measures |
| `references/<key>.yaml` | A source title and HTTPS URL |
| [biomarkers](biomarkers/) and [risk factors](risk-factors/) | Reserved for future collections |

## Record fields

| Field | Convention |
| --- | --- |
| `id` | Unique across conditions, symptoms and tests. Use lowercase letters, digits and single hyphens. Match the filename exactly. |
| `name` | Display name in the library |
| `aliases` | One or more distinct synonyms or abbreviations for search |
| `summary` | A brief, original explanation in everyday language |
| `review_status` | Only `draft` is currently accepted |
| `sources` | One or more distinct keys matching the filenames in [references](references/), without extensions |
| `order` | Optional nonnegative integer for preserving v1 collection order. Unspecified entries follow ordered entries. Ties follow sorted file paths. This field stays out of JSON. |

Conditions also require a display `category` and nonempty lists of distinct `symptoms` and `tests` IDs. The specialty folder organizes files and can differ from the display category. Use one canonical path even if several specialties apply.

References contain only `title` and `url`. Reference keys have a separate namespace, so `references/tsh.yaml` and `tests/tsh.yaml` can coexist. The compiler expands source keys to objects and adds reverse disease links to symptoms and tests. Every symptom and test must be linked to a condition.

See the [Zod schema](../schemas/library.ts), [file loader](../scripts/load.ts) and [relationship checks](../scripts/library.ts). Run `npm test` from the repository root before submitting changes.
