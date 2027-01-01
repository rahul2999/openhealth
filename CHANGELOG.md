# Changelog

## Unreleased

- Added sourced findings to 663 previously empty directory entries. Of these, 30 have disease-specific test links and 54 others have measurement links only. The remaining 5,333 entries have no sourced findings.
- Added 34 unreviewed profiles, 15 symptoms and signs, seven blood tests and seven biomarker or result entries. Profile references include MedlinePlus and NHLBI.
- Added evidence links for selected Mondo definitions and feature relationships, including the source line in the pinned release. Expanded disease-specific selections from Disease Ontology.

- Linked 644 previously empty directory entries to sourced findings, leaving 5,996 without findings. Of the 644, 46 have disease-specific blood tests and 52 more have measurement links only.
- Added 55 unreviewed profiles, 22 plain-language signs and symptoms, five blood tests and four biomarkers. The explorer now recognizes terms such as low muscle tone and hearing loss.
- Added disease-specific definition excerpts, independently matched HPO author statements and 25 verified name variants. See the [evidence rules](docs/EVIDENCE.md).

- Added sourced symptoms or findings to 631 previously empty terms. Of these, 21 have disease-specific test links and 98 have indirect measurement links. The remaining 6,640 gaps are explicit.
- Added 26 draft condition profiles, 13 symptoms and signs, 86 tests and 113 biomarkers. Included references for each and distinguished monitoring from screening in profile summaries.
- Added separate evidence labels for Disease Ontology symptom statements and AI-curated DisMech reports, with links to the source record and publication where available.

- Merged all 12,479 non-root directory terms and two standalone profiles into a searchable, scrollable Library with a combined `conditions.json` API and individual JSON export.
- Expanded the Cytoscape.js graph with source inspection, reported features, linked measurements, condition comparison, shortest paths, expanded canvas and PNG download.

- Added coverage and gap filters for 12,479 directory terms, including 121,672 cited disease–feature associations. See [clinical evidence](docs/EVIDENCE.md).
- Added multi-feature search, expandable references and separate links for tests that measure reported findings.
- Expanded the YAML library to 42 profiles, 54 symptoms, 57 blood tests and 72 biomarkers.

- Added a sourced Disease Ontology directory, a Cytoscape.js graph with two views, dedicated blood test and biomarker navigation, and developer downloads.
- Expanded the linked library to 26 condition profiles, 47 symptoms, 26 tests and 41 biomarkers. A profile can now have an empty test list.

- Grouped reference guides in [docs](docs/) and kept contribution, conduct and security policies at the repository root.
- Split conditions, symptoms, blood tests and references into individual YAML files. The v1 JSON files remain unchanged.
- Added filename and specialty directory checks, contributor guidance and GitHub issue templates.

## Earlier milestones

- [Symptom explorer and TypeScript migration](https://github.com/rahul2999/openhealth/commit/05d6f4b) added multi-symptom filtering, related tests and the static Astro and React app.
- [Initial library](https://github.com/rahul2999/openhealth/commit/a2d9def) introduced four conditions, 15 symptoms, six tests and the v1 API.
