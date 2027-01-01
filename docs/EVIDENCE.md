# Clinical evidence and coverage

OpenHealth is an educational draft without clinical review. A directory term can describe a broad category, a specific disease or a subtype. An empty entry means the selected sources and rules yielded no association. It says nothing about whether a feature occurs or a test is useful.

## What the numbers mean

The [manifest](../public/api/v1/index.json) counts each non-root term once per row. Rows overlap.

| Directory terms | Evidence available |
| ---: | --- |
| 12,479 | Coverage record, including empty records |
| 7,146 | One or more profile symptoms or reported clinical features |
| 7,054 | At least one imported feature across all sources |
| 508 | DisMech findings with a publication reference |
| 470 | Findings from selected Mondo definitions or explicit feature relationships |
| 767 | Findings linked to explicit wording in Disease Ontology definitions |
| 5,200 | HPO annotations with PubMed or Orphanet references |
| 287 | Selected traceable HPO author statements with matching OMIM references |
| 5,020 | At least one plain-language symptom or sign, via a profile or explicit HPO mapping |
| 1,926 | Any blood test connection |
| 1,807 | A test measures a quantity related to a reported finding |
| 1,600 | Both a plain-language symptom or sign and a blood test connection of either kind |
| 136 | A profile links symptoms and disease-specific tests |
| 5,333 | No sourced symptom or finding in this build |
| 10,553 | No blood test connection in this build |

The 128,069 unique imported disease–feature pairs use 9,150 different HPO terms. A feature can be an examination finding, a laboratory abnormality or a symptom. Several sources can support a single pair. Frequencies belong to the cited report and may describe very small groups. They cannot estimate an individual's likelihood of disease. Separate observations may come from different people.

## Follow the sources

Open [Duchenne muscular dystrophy](https://rahul2999.github.io/openhealth/#directory/DOID:11723). **Profile sources** links to [MedlinePlus](https://medlineplus.gov/ency/article/000705.htm), which discusses both muscle weakness and blood creatine kinase testing. Profile citations cover the record as a whole. Each test has its own description and sources.

Under **Tests that measure a reported finding**, expand the elevated creatine kinase feature. Its evidence includes [PMID 29067653](https://pubmed.ncbi.nlm.nih.gov/29067653/) and [Orphanet 98896](https://www.orpha.net/en/disease/detail/98896). The [test reference](https://medlineplus.gov/lab-tests/creatine-kinase/) describes the assay. A measurement link alone does not establish an indication for testing. The two kinds of link can coexist. Keep them separate in API clients.

[Autoimmune hemolytic anemia](https://rahul2999.github.io/openhealth/#directory/DOID:718) shows a direct link to the [direct antiglobulin test](https://medlineplus.gov/ency/article/003344.htm). [Kartagener syndrome](https://rahul2999.github.io/openhealth/#directory/DOID:0050144) shows how to inspect the original wording for a definition-based finding.

## How records are joined

1. [YAML profiles](../data/diseases/) link directly by DOID where available. Two profiles lack an explicit directory match. They remain searchable in the profile collection.
2. The [importer](../scripts/clinical.ts) uses unique Mondo `skos:exactMatch` identifiers between Disease Ontology and OMIM or Orphanet within each namespace. It skips obsolete entries and filters grouping, susceptibility and other specified subsets. No association propagates to a parent or child. A name alone cannot create a match.
3. For 204 additional leaf terms, an explicit [list](../data/clinical/cross-references.yaml) selects unique MIM cross-references from Disease Ontology. The build requires a single unambiguous identifier and rejects an existing Mondo DOID mapping or a conflicting Mondo match. It checks the HPO annotation name against the primary name, ignoring case and surrounding spaces. For 25 [explicit name variants](../data/clinical/annotation-names.yaml), the selected HPO name must also match the primary name or an exact Disease Ontology synonym after normalizing punctuation and spacing. The API labels these records with `crossReference` instead of `mondo`.
4. The importer keeps positive phenotypic abnormalities (aspect P) with an active HPO ID. Most annotations cite PubMed or Orphanet. It accepts published clinical studies (PCS) and traceable author statements (TAS). It excludes electronic annotations (IEA). For [selected leaf terms](../data/clinical/author-statements.yaml) only, the importer also accepts HPO traceable author statements when the reference matches the annotation’s OMIM disease ID and both Disease Ontology and Mondo independently map to that unique ID. These links point to catalog entries. They carry no claim that OpenHealth has checked the primary literature. The importer uses the HPO annotation file and does not copy text from OMIM. A negative qualifier or a zero frequency suppresses the pair even if another row reports it. See the [HPO annotation format](https://github.com/obophenotype/human-phenotype-ontology/blob/master/docs/annotations/phenotype_hpoa.md).
5. For terms without PubMed or Orphanet HPO annotations, [additional.ts](../scripts/additional.ts) admits three supplemental sources. The build suppresses existing negative pairs and skips features that repeat the term name or an alias. These records are unreviewed.
   - [DisMech](https://github.com/monarch-initiative/dismech/releases/tag/v0.1.51) is AI-curated. A unique exact Mondo mapping and a top-level HPO phenotype are required. The [extractor](../scripts/dismech.ts) selects human clinical support with a PMID, filters selected qualifiers and common negations, and requires a matching HPO label or exact synonym in the supporting excerpt. These checks can miss context or misattribution. Open the cited publication to check the claim. No excerpts are stored.
   - For Disease Ontology, the importer reads explicit `has_symptom` clauses and uses a [restricted phrase list](../data/clinical/definition-features.yaml). The build also checks [selected disease-specific phrases](../data/clinical/definition-findings.yaml) against the pinned definition and an HPO label or exact synonym. The evidence links to the definition and includes the matched phrase. No wording match automatically creates an association in a different record. A description may reflect a subset of cases.
   - For [selected Mondo records](../data/clinical/mondo-findings.yaml), the [importer](../scripts/mondo.ts) verifies a unique exact DOID mapping. Each selected HPO identifier must appear in a positive feature relationship or have a label or exact synonym matching the selected phrase in the definition. Evidence includes the Mondo identifier, release line number and, when available, selected identifiers cited by the definition. A source for a definition may describe only some patients or a complication. These links are unreviewed. For example, [pterygium](https://rahul2999.github.io/openhealth/#directory/DOID:0002116) links to [Mondo 0005085](https://monarchinitiative.org/MONDO:0005085) and its [NCI Thesaurus source](https://evsexplore.semantics.cancer.gov/evsexplore/concept/ncit/C133744).
6. [Symptom mappings](../data/clinical/symptoms.yaml) and [measurement mappings](../data/clinical/measurements.yaml) are local editorial choices keyed to specific HPO IDs. A panel may cover only part of the evaluation. These mappings never add a disease-specific test to a profile.

The [automated checks](../test/clinical.test.ts) compare evidence with the pinned HPO annotations, definitions or DisMech extract and check identifiers, references and links. They cannot verify the conclusions of an article or replace clinical review. Report errors with the DOID, feature ID and source through [support](SUPPORT.md). Omit personal information.

## Sources and attribution

- The [Disease Ontology snapshot](../data/ontology/) is dated 2026-12-22 and published under CC0.
- This service uses the [Human Phenotype Ontology](https://hpo.jax.org/) from the Human Phenotype Ontology Consortium, [release 2026-12-09](https://github.com/obophenotype/human-phenotype-ontology/releases/tag/v2026-12-09). See the [HPO terms](https://human-phenotype-ontology.github.io/license.html) and [Gargano et al., The Human Phenotype Ontology in 2024](https://doi.org/10.1093/nar/gkad1005). OpenHealth indexes selected source rows and retains their identifiers, labels and qualifiers. Its mappings and filters are separate from the original files.
- Disease identifier mappings, selected definition phrases and feature relationships are adapted from the Monarch Initiative's [Mondo Disease Ontology, 2026-12-01](https://github.com/monarch-initiative/mondo/releases/tag/v2026-12-01) under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
- Orphanet data from INSERM via HPO, [Orphadata Science](https://www.orphadata.com/), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). OpenHealth selects and groups records by disease. Its results may differ from the original data. Orphanet does not endorse OpenHealth or take responsibility for its outputs. See [reuse guidance](https://www.orphadata.com/faq/).

- The [DisMech v0.1.51 identifier extract](../data/clinical/dismech.tsv) is derived from the Monarch Initiative [release](https://github.com/monarch-initiative/dismech/releases/tag/v0.1.51). The [BSD notice](../public/dismech-license.txt) accompanies the site.
- [MedlinePlus](https://medlineplus.gov/lab-tests/) and other clinical references are linked from each authored profile, test and marker. A direct link may describe screening, diagnosis or follow-up. Read the profile for context. The catalog is selective and panel composition varies.

These source terms apply to their respective datasets. OpenHealth's own licensing is unchanged.

## Reproduce the build

The first `npm run generate` downloads roughly 97 MB of unmodified HPO and Mondo release files. [releases.ts](../scripts/releases.ts) pins URLs and checks SHA-256 digests on every use. The ignored `.clinical-cache/` allows subsequent builds offline after dependency installation. Keep raw releases and generated clinical JSON out of Git. The deployment includes the generated API. For a refresh, verify release terms, digests, mappings, evidence exclusions and coverage changes before publishing.

Routine builds verify the digest of the committed DisMech extract. To reproduce it separately, use `node scripts/dismech.ts` with `unzip` available. The script verifies the release archive before extraction. Rows contain DOID, HPO ID, Mondo ID, disorder filename, one-based phenotype index and PMID, separated by tabs. Review changes before updating the digest in `scripts/additional.ts`.
