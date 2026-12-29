# Disease Ontology snapshot

[Human Disease Ontology](https://github.com/DiseaseOntology/HumanDiseaseOntology) provides a standardized disease classification. This project includes a lossless gzip copy of the [2026-12-22 OBO file](https://github.com/DiseaseOntology/HumanDiseaseOntology/blob/cdfe5a384de6618e6d2dca8016d17835520448e9/src/ontology/doid.obo) published under [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/). This dedication applies to the source ontology. OpenHealth's own licensing has not changed.

The uncompressed SHA-256 digest is `10c37c09934191a3a415d7f526099a55db83b42bd48e44ccc0559e73b79e1669`. The [importer](../../scripts/ontology.ts) verifies this before reading the file. The directory can be reproduced offline. The [clinical evidence build](../../docs/EVIDENCE.md) also requires cached HPO and Mondo releases.

## Scope and provenance

The release includes 12,479 active terms below the root. These span broad categories, specific diseases and subtypes. Every entry links to its term page. Of these entries, 10,209 contain a definition and references from the snapshot. Other terms retain names and hierarchy only. Original citations can include older or nonclinical sources. They have not been individually reviewed.

The site uses direct `is_a` relationships and exact synonyms. It excludes obsolete entries. The API retains the root `DOID:4` for navigation but excludes it from counts. A YAML condition can supply a `doid` to cross-link one explicit mapping. The build never infers symptoms, tests or diagnoses from a definition, parent category or shared name.

## Refreshing

Choose a specific upstream commit. Verify the release and license headers and compare any obsolete identifiers against the YAML profiles. Download the OBO file, compress with `gzip -n -9`, and update the digest and source commit in the importer. Review new tags, counts and references. Run `npm test`, check the hierarchy and update the documentation before committing.
