# OpenHealth

[Health library](https://rahul2999.github.io/openhealth/) · [Symptom explorer](https://rahul2999.github.io/openhealth/#explorer) · [API docs](https://rahul2999.github.io/openhealth/#api) · [JSON manifest](https://rahul2999.github.io/openhealth/api/v1/index.json)

A static web app for exploring relationships between conditions, symptoms and blood tests. YAML records generate both the website's data and a versioned JSON API. No database, server-side application, accounts or AI credentials are required.

**Educational drafts only.** These entries have not been clinically reviewed. The library is intentionally incomplete. Associations do not indicate likelihood, establish or exclude a diagnosis, or recommend tests. Consult a qualified professional for personal medical questions.

## Try it

Search for **tired** and open **Fatigue**. Follow **Hypothyroidism** to **Thyroid-stimulating hormone** to see which other conditions share that test. Each entry links to its sources and raw JSON.

In the **Symptom explorer**, select **Fatigue** and **Increased appetite**. The current library lists both under hyperthyroidism and type 2 diabetes. Add **Increased thirst** to narrow the list. Each result links to its own blood tests. Only records containing every selected symptom appear, in alphabetical order. No shared record means the combination is missing from this small dataset. It cannot rule out a condition.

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

## Read the API

Use HTTP GET under `https://rahul2999.github.io/openhealth/api/v1/`. Files are also [committed in Git](public/api/v1) for offline use or pinning to a commit.

| File | Contents |
| --- | --- |
| `index.json` | Version, notice, paths and counts |
| `diseases.json`, `symptoms.json`, `tests.json` | Arrays of complete entries |
| `diseases/hypothyroidism.json` | Condition with symptom and test IDs |
| `symptoms/fatigue.json`, `tests/tsh.json` | Individual records with linked disease IDs |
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

IDs are stable lowercase slugs. Lookups contain no ranking. Combine lists client-side. There are no query parameters or write endpoints.

## Contribute a record

1. Add authoritative references to [sources.yaml](data/sources.yaml). Summarize in your own words and cite evidence for each relationship.
2. Edit the relevant array in [data](data/). Use a unique ID, a plain-language summary, aliases, source keys and `review_status: draft`. Only conditions define links to symptoms and tests. Reverse links are generated.
3. Check the [schema](scripts/library.ts). Run `npm test` and commit both YAML and regenerated `public/api/v1` files. Do not edit generated files manually.
4. Open a pull request describing the evidence and limitations. Automated checks verify structure and links, never clinical accuracy.

GitHub Actions checks pull requests and publishes passing builds on main to GitHub Pages. To host a fork, select **GitHub Actions** as the Pages source and update site and repository URLs.
