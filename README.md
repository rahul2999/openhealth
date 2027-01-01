# OpenHealth

[Health library](https://rahul2999.github.io/openhealth/) · [Symptom explorer](https://rahul2999.github.io/openhealth/#explorer) · [Disease directory](https://rahul2999.github.io/openhealth/#directory) · [Graph](https://rahul2999.github.io/openhealth/#graph) · [Developers](https://rahul2999.github.io/openhealth/#developers) · [JSON manifest](https://rahul2999.github.io/openhealth/api/v1/index.json)

A static web app for exploring relationships between conditions, symptoms and blood tests. YAML profiles and pinned Disease Ontology, HPO, Mondo and DisMech releases power the website and a versioned JSON API. No database, server-side application, accounts or AI credentials are required.

**Educational drafts only.** These entries have not been clinically reviewed. The library is intentionally incomplete. Associations do not indicate likelihood, establish or exclude a diagnosis, or recommend tests. Consult a qualified professional for personal medical questions.

## Coverage

| Collection | What it contains |
| --- | --- |
| [Library conditions](https://rahul2999.github.io/openhealth/api/v1/conditions.json) | 12,481 searchable entries. All non-root terms plus two standalone profiles. Each linked profile appears once. |
| [Disease directory](data/ontology/) | 12,479 terms including subtypes and broader categories. All link to their Disease Ontology record. 10,209 have a definition and citations. |
| [Condition profiles](data/diseases/) | 157 separately authored drafts used for symptom matching. 155 have explicit directory links. |
| [Symptoms](data/symptoms/) | 104 entries with names and aliases |
| [Blood tests](data/tests/) | 155 tests and panels |
| [Biomarkers](data/biomarkers/) | 196 measurements, estimates and findings |

The [clinical evidence index](docs/EVIDENCE.md) covers all 12,479 terms. **7,146** have sourced symptoms or clinical findings. **1,600** have both a plain-language symptom or sign and a lab connection. **136** have disease-specific test links. A further **1,790** have measurement links alone. The remaining **5,333** terms have no sourced findings yet. Supplemental sources include AI-curated [DisMech](https://github.com/monarch-initiative/dismech/releases/tag/v0.1.51) records. Check the cited paper before relying on an association.

This service uses the [Human Phenotype Ontology](https://hpo.jax.org/) (2026-12-09), including Orphanet data and selected HPO author statements citing OMIM records, and selected definitions, features and mappings from [Mondo](https://mondo.monarchinitiative.org/) (2026-12-01). See [sources and attribution](docs/EVIDENCE.md).

## Try it

In the **Health library**, scroll through the condition list, reverse the sort order, or search for a name, synonym or identifier such as `DOID:0051081`. Each imported entry displays its source and review status. Entries can lack a definition or clinical links.

The Cytoscape.js knowledge graph has four views.

- [Explore](https://rahul2999.github.io/openhealth/#graph/type-2-diabetes) shows symptoms and tests. **Show measurements** adds a sample of related biomarkers or assays. Follow a node to see the rest of its links. Select a line or book icon for its source.
- [Compare](https://rahul2999.github.io/openhealth/#graph/compare/type-2-diabetes/hyperthyroidism) groups exact links into **Shared**, **A only** and **B only**. A difference may reflect incomplete documentation.
- [Find a path](https://rahul2999.github.io/openhealth/#graph/path/type-2-diabetes/glycated-hemoglobin) traces one shortest connection and describes each step. A path is a way to browse records. It cannot establish causation or likelihood.
- [Hierarchy](https://rahul2999.github.io/openhealth/#graph/DOID:9352) shows broader and narrower Disease Ontology terms separately.

Use search to change the selected records. Drag nodes, zoom, fit the graph, expand the canvas or save the visible network as a PNG. The connections list provides keyboard access to records and link sources.

Search for **tired** and open **Fatigue**. Follow **Hypothyroidism** to **Thyroid-stimulating hormone** to see which other conditions share that test. Each entry links to its sources and raw JSON.

In the **Symptom explorer**, select **Fatigue** and **Increased appetite**. The current profiles include Graves disease, hyperthyroidism and both types of diabetes. Add **Increased thirst** to narrow the list. Results link to blood tests where the record documents them. Only records containing every selected symptom appear, in alphabetical order. No shared record means the combination is missing from the current dataset. It cannot rule out a condition.

Try **Seizure** and **Hypotonia** from the reported features in the explorer. Open a directory match, then expand a feature to check its references. The directory also filters for missing evidence.

Symptom explorer selections stay in memory as you open a condition or test and return. Clear them with **Clear all** or reload the page. Selections are never added to the URL or stored by the app.

The app filters data in the browser. Search text stays on the device. **Copy AI context** copies the selected public record, linked records, sources and limitations to the clipboard. It does not contact an AI service. The host receives ordinary requests for site files. Keep personal health information out of searches, issues and pull requests.

## Run locally

Use Node.js 24.14.1 or later and npm. The app uses Astro in static mode, React and strict TypeScript. Tailwind CSS and a [shadcn/ui button](src/components/ui/button.tsx) style the controls. MiniSearch indexes names and aliases in memory. Zod validates YAML before the build.

```sh
git clone https://github.com/rahul2999/openhealth.git
cd openhealth
npm ci
npm test
npm start
```

The first build downloads about 97 MB of pinned clinical sources into an ignored local cache. Open http://localhost:4173/. Use `npm run dev` for live editing, restarting after YAML changes. Run `npm run build` to generate `dist/`. GitHub Actions uses the `/openhealth` base path. Adjust `astro.config.ts` for another subdirectory. The build recreates `dist/` and `public/api/v1/` from scratch.

## Repository layout

```text
openhealth/
├── data/
│   ├── diseases/         # One subfolder per specialty
│   │   ├── autoimmune/
│   │   ├── cardiovascular/
│   │   ├── digestive/
│   │   ├── endocrine/
│   │   ├── hematology/
│   │   ├── infectious/
│   │   ├── metabolic/
│   │   ├── neurological/
│   │   ├── neuromuscular/
│   │   ├── renal/
│   │   ├── respiratory/
│   │   └── rheumatology/
│   ├── symptoms/
│   ├── tests/
│   ├── biomarkers/
│   ├── clinical/         # Explicit symptom, assay and identifier mappings
│   ├── ontology/         # Pinned CC0 release
│   ├── risk-factors/     # Reserved
│   └── references/
├── docs/                 # Guides and project policies
├── schemas/              # Zod validation
├── scripts/              # Load YAML and build JSON
├── src/                  # Astro, React and TypeScript
├── public/api/v1/        # Generated static endpoints
├── test/                 # Data, API and explorer tests
└── .github/              # CI, deployment and contribution templates
```

## Read the API

Start with the [manifest](https://rahul2999.github.io/openhealth/api/v1/index.json) or try the [fatigue lookup](https://rahul2999.github.io/openhealth/api/v1/by-symptom/fatigue.json). See [API.md](docs/API.md) for endpoints and a multi-symptom example.

## Contribute

Each [data record](data/README.md) lives in its own YAML file. Follow the [contribution guide](CONTRIBUTING.md) to propose changes. Run `npm test` and commit regenerated JSON alongside edits. GitHub Actions verifies pull requests and publishes passing builds on the main branch to GitHub Pages.

## [Project guides](docs/)

| Topic | Read |
| --- | --- |
| Design and plans | [Architecture](docs/ARCHITECTURE.md) · [Roadmap](docs/ROADMAP.md) · [Changelog](CHANGELOG.md) |
| Using the library | [Medical limitations](docs/DISCLAIMER.md) · [Privacy](docs/PRIVACY.md) |
| Community | [Support](docs/SUPPORT.md) · [Code of conduct](CODE_OF_CONDUCT.md) · [Security](SECURITY.md) |
