# OpenHealth

[Health library](https://rahul2999.github.io/openhealth/) · [Symptom explorer](https://rahul2999.github.io/openhealth/#explorer) · [Disease directory](https://rahul2999.github.io/openhealth/#directory) · [Graph](https://rahul2999.github.io/openhealth/#graph) · [Developers](https://rahul2999.github.io/openhealth/#developers) · [JSON manifest](https://rahul2999.github.io/openhealth/api/v1/index.json)

A static web app for exploring relationships between conditions, symptoms and blood tests. YAML profiles and a pinned Disease Ontology snapshot power the website and a versioned JSON API. No database, server-side application, accounts or AI credentials are required.

**Educational drafts only.** These entries have not been clinically reviewed. The library is intentionally incomplete. Associations do not indicate likelihood, establish or exclude a diagnosis, or recommend tests. Consult a qualified professional for personal medical questions.

## Coverage

| Collection | What it contains |
| --- | --- |
| [Disease directory](data/ontology/) | 12,479 terms including subtypes and broader categories. All link to their Disease Ontology record. 10,209 have a definition and citations. |
| [Condition profiles](data/diseases/) | 26 separately authored drafts used for symptom matching. 24 have explicit directory links. |
| [Symptoms](data/symptoms/) | 47 entries with names and aliases |
| [Blood tests](data/tests/) | 26 tests and panels |
| [Biomarkers](data/biomarkers/) | 41 measurements, estimates and findings |

The collections overlap. A directory term does not automatically have clinical links.

## Try it

Open the [Cytoscape.js graph](https://rahul2999.github.io/openhealth/#graph/chronic-kidney-disease), choose **Comprehensive metabolic panel**, then **Creatinine**. The connections list offers keyboard navigation and pages through larger neighborhoods. Switch to **Disease hierarchy** to view broader and narrower terms.

Search for **tired** and open **Fatigue**. Follow **Hypothyroidism** to **Thyroid-stimulating hormone** to see which other conditions share that test. Each entry links to its sources and raw JSON.

In the **Symptom explorer**, select **Fatigue** and **Increased appetite**. The current library lists both under hyperthyroidism and type 2 diabetes. Add **Increased thirst** to narrow the list. Results link to blood tests where the record documents them. Only records containing every selected symptom appear, in alphabetical order. No shared record means the combination is missing from this small dataset. It cannot rule out a condition.

Selections stay in memory as you open a condition or test and return. Clear them with **Clear all** or reload the page. Selections are never added to the URL or stored by the app.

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

Open http://localhost:4173/. Use `npm run dev` for live editing, restarting after YAML changes. Run `npm run build` to generate `dist/`. GitHub Actions uses the `/openhealth` base path. Adjust `astro.config.ts` for another subdirectory. The build recreates `dist/` and `public/api/v1/` from scratch.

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
│   │   ├── neurological/
│   │   ├── renal/
│   │   ├── respiratory/
│   │   └── rheumatology/
│   ├── symptoms/
│   ├── tests/
│   ├── biomarkers/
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
