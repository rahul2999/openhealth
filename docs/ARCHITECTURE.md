# Architecture

OpenHealth produces a static website and a read-only JSON API. Both use YAML records and pinned upstream releases. No application server or database runs in production.

## Build path

1. [load.ts](../scripts/load.ts) discovers YAML files, checks paths, parses the records and preserves the collection order. [Zod](../schemas/library.ts) defines the accepted fields.
2. [library.ts](../scripts/library.ts) enforces unique IDs, resolves references and builds reverse relationships. Invalid links or unlinked symptoms stop the build. The [clinical importer](../scripts/clinical.ts) checks that every test has a condition, a supported measurement link or a sourced biomarker.
3. [build.ts](../scripts/build.ts) regenerates [public/api/v1](../public/api/v1/), including the [clinical index and evidence files](EVIDENCE.md), a manifest, collections, individual records and reverse lookups.
4. [Astro](../src/pages/index.astro) reads the four YAML collections at build time, renders HTML and passes a snapshot to [React](../src/components/App.tsx). Static assets and JSON are copied into `dist/`.
5. [GitHub Actions](../.github/workflows/site.yml) builds the app, checks TypeScript, runs tests and checks for stale generated files. Passing builds on the main branch deploy to GitHub Pages.

## Browser behavior

[MiniSearch and the explorer](../src/lib/library.ts) operate in memory. For a nonempty selection, a condition is included only if its symptom IDs contain every selected ID. The [explorer](../src/components/Explorer.tsx) lists matching conditions alphabetically and resolves their test IDs separately. Clearing the selection returns to the initial view.

The [Library](../src/components/Library.tsx) and [directory](../src/components/Directory.tsx) share a cached ontology and clinical index. The [merge](../src/lib/conditions.ts) joins records only by the explicit profile mapping and keeps profiles with no DOID. Both the Library and combined API use this merge. [LibraryRows](../src/components/LibraryRows.tsx) maintains the full scroll height while drawing a window of 22 entries. Opening an imported term with findings fetches its evidence file.

The [graph](../src/components/Graph.tsx) loads Cytoscape.js on demand. The [clinical network](../src/lib/network.ts) indexes direct profile links, reported features and explicit symptom and assay mappings in both directions. A breadth-first search finds a shortest path in this unweighted graph. Comparisons use exact neighbor IDs. The [disease hierarchy](../src/lib/graph.ts) is separate and contributes no edges to clinical path search.

The [canvas](../src/components/GraphCanvas.tsx) receives only the chosen path or a bounded neighborhood. It draws up to eight direct links per page, four for shared comparisons, and can add up to five measurement nodes. The connection list exposes link details without requiring canvas interaction. HPO evidence loads by DOID suffix when requested.

See [API examples](API.md), [privacy](PRIVACY.md) and the [data guide](../data/README.md).
