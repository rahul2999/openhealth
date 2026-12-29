# Architecture

OpenHealth produces a static website and a read-only JSON API. Both use YAML records and pinned upstream releases. No application server or database runs in production.

## Build path

1. [load.ts](../scripts/load.ts) discovers YAML files, checks paths, parses the records and preserves the collection order. [Zod](../schemas/library.ts) defines the accepted fields.
2. [library.ts](../scripts/library.ts) enforces unique IDs, resolves references and builds reverse relationships. Invalid links or unlinked symptoms stop the build. The [clinical importer](../scripts/clinical.ts) checks that every test has a condition or a supported measurement link.
3. [build.ts](../scripts/build.ts) regenerates [public/api/v1](../public/api/v1/), including the [clinical index and evidence files](EVIDENCE.md), a manifest, collections, individual records and reverse lookups.
4. [Astro](../src/pages/index.astro) reads the four YAML collections at build time, renders HTML and passes a snapshot to [React](../src/components/App.tsx). Static assets and JSON are copied into `dist/`.
5. [GitHub Actions](../.github/workflows/site.yml) builds the app, checks TypeScript, runs tests and checks for stale generated files. Passing builds on the main branch deploy to GitHub Pages.

## Browser behavior

[MiniSearch and the explorer](../src/lib/library.ts) operate in memory. For a nonempty selection, a condition is included only if its symptom IDs contain every selected ID. The [explorer](../src/components/Explorer.tsx) lists matching conditions alphabetically and resolves their test IDs separately. Clearing the selection returns to the initial view.

[Directory search](../src/components/Directory.tsx) loads the [ontology snapshot](../data/ontology/) as a separate JSON request on first use and reuses it in memory. The directory and explorer also load the clinical index on demand. Opening a term with reported findings loads one evidence file. The initial library excludes these files and Cytoscape.js.

The [graph](../src/components/Graph.tsx) dynamically loads Cytoscape.js. It shows the local neighborhood of the selected node and at most ten links per page. [Graph relationships](../src/lib/graph.ts) come from either the profile collections or ontology parent and child IDs. A parallel list exposes the same edges without requiring a canvas interaction.

See [API examples](API.md), [privacy](PRIVACY.md) and the [data guide](../data/README.md).
