# Clinical evidence and coverage

OpenHealth is an educational draft without clinical review. A directory term can describe a broad category, a specific disease or a subtype. An empty entry means the selected sources and rules yielded no association. It says nothing about whether a feature occurs or a test is useful.

## What the numbers mean

The [manifest](../public/api/v1/index.json) counts each non-root term once per row. Rows overlap.

| Directory terms | Evidence available |
| ---: | --- |
| 12,479 | Coverage record, including empty records |
| 5,839 | One or more profile symptoms or reported clinical features |
| 5,807 | At least one imported feature across all sources |
| 508 | DisMech findings with a publication reference |
| 196 | Explicit symptom statements in Disease Ontology definitions |
| 5,175 | HPO annotations with PubMed or Orphanet references |
| 2,932 | At least one plain-language symptom or sign, via a profile or explicit HPO mapping |
| 1,723 | Any blood test connection |
| 1,676 | A test measures a quantity related to a reported finding |
| 1,149 | Both a plain-language symptom or sign and a blood test connection of either kind |
| 60 | A profile links symptoms and disease-specific tests |
| 6,640 | No sourced symptom or finding in this build |
| 10,756 | No blood test connection in this build |

The 124,531 unique imported disease–feature pairs use 9,080 different HPO terms. A feature can be an examination finding, a laboratory abnormality or a symptom. Several sources can support a single pair. Frequencies belong to the cited report and may describe very small groups. They cannot estimate an individual's likelihood of disease. Separate observations may come from different people.

## Follow the sources

Open [Duchenne muscular dystrophy](https://rahul2999.github.io/openhealth/#directory/DOID:11723). **Profile sources** links to [MedlinePlus](https://medlineplus.gov/ency/article/000705.htm), which discusses both muscle weakness and blood creatine kinase testing. Profile citations cover the record as a whole. Each test has its own description and sources.

Under **Tests that measure a reported finding**, expand the elevated creatine kinase feature. Its evidence includes [PMID 29067653](https://pubmed.ncbi.nlm.nih.gov/29067653/) and [Orphanet 98896](https://www.orpha.net/en/disease/detail/98896). The [test reference](https://medlineplus.gov/lab-tests/creatine-kinase/) describes the assay. A measurement link alone does not establish an indication for testing. The two kinds of link can coexist. Keep them separate in API clients.

## How records are joined

1. [YAML profiles](../data/diseases/) link directly by DOID where available. Two profiles lack an explicit directory match. They remain searchable in the profile collection.
2. The [importer](../scripts/clinical.ts) uses unique Mondo `skos:exactMatch` identifiers between Disease Ontology and OMIM or Orphanet within each namespace. It skips obsolete entries and filters grouping, susceptibility and other specified subsets. No association propagates to a parent or child. A name alone cannot create a match.
3. For 179 additional leaf terms, an explicit [list](../data/clinical/cross-references.yaml) selects unique MIM cross-references from Disease Ontology. The build checks the exact primary name ignoring case, requires a single unambiguous identifier, and rejects an existing Mondo DOID mapping or a conflicting Mondo match. The API labels these records with `crossReference` instead of `mondo`.
4. The importer keeps positive phenotypic abnormalities (aspect P) with an active HPO ID and PubMed or Orphanet references. It accepts published clinical studies (PCS) and traceable author statements (TAS). It excludes electronic annotations (IEA), OMIM-only citations and unsupported reference formats. A negative qualifier or a zero frequency suppresses the pair even if another row reports it. See the [HPO annotation format](https://github.com/obophenotype/human-phenotype-ontology/blob/master/docs/annotations/phenotype_hpoa.md).
5. For terms without accepted HPO annotations, [additional.ts](../scripts/additional.ts) admits two supplemental sources. The build suppresses existing negative pairs and skips features that repeat the term name or an alias. These records are unreviewed.
   - [DisMech](https://github.com/monarch-initiative/dismech/releases/tag/v0.1.51) is AI-curated. A unique exact Mondo mapping and a top-level HPO phenotype are required. The [extractor](../scripts/dismech.ts) selects human clinical support with a PMID, filters selected qualifiers and common negations, and requires a matching HPO label or exact synonym in the supporting excerpt. These checks can miss context or misattribution. Open the cited publication to check the claim. No excerpts are stored.
   - For Disease Ontology, the importer reads explicit `has_symptom` clauses and uses a [restricted phrase list](../data/clinical/definition-features.yaml). The evidence links to the definition and includes the matched phrase. A description may reflect a subset of cases.
6. [Symptom mappings](../data/clinical/symptoms.yaml) and [measurement mappings](../data/clinical/measurements.yaml) are local editorial choices keyed to specific HPO IDs. A panel may cover only part of the evaluation. These mappings never add a disease-specific test to a profile.

The [automated checks](../test/clinical.test.ts) compare evidence with the pinned HPO annotations, definitions or DisMech extract and check identifiers, references and links. They cannot verify the conclusions of an article or replace clinical review. Report errors with the DOID, feature ID and source through [support](SUPPORT.md). Omit personal information.

## Sources and attribution

- The [Disease Ontology snapshot](../data/ontology/) is dated 2026-12-22 and published under CC0.
- This service uses the [Human Phenotype Ontology](https://hpo.jax.org/) from the Human Phenotype Ontology Consortium, [release 2026-12-09](https://github.com/obophenotype/human-phenotype-ontology/releases/tag/v2026-12-09). See the [HPO terms](https://human-phenotype-ontology.github.io/license.html) and [Gargano et al., The Human Phenotype Ontology in 2024](https://doi.org/10.1093/nar/gkad1005). OpenHealth indexes selected source rows and retains their identifiers, labels and qualifiers. Its mappings and filters are separate from the original files.
- Disease identifier mappings are extracted from the Monarch Initiative's [Mondo Disease Ontology, 2026-12-01](https://github.com/monarch-initiative/mondo/releases/tag/v2026-12-01) under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
- Orphanet data from INSERM via HPO, [Orphadata Science](https://www.orphadata.com/), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). OpenHealth selects and groups records by disease. Its results may differ from the original data. Orphanet does not endorse OpenHealth or take responsibility for its outputs. See [reuse guidance](https://www.orphadata.com/faq/).

- The [DisMech v0.1.51 identifier extract](../data/clinical/dismech.tsv) is derived from the Monarch Initiative [release](https://github.com/monarch-initiative/dismech/releases/tag/v0.1.51). The [BSD notice](../public/dismech-license.txt) accompanies the site.
- [MedlinePlus](https://medlineplus.gov/lab-tests/) and other clinical references are linked from each authored profile, test and marker. A direct link may describe screening, diagnosis or follow-up. Read the profile for context. The catalog is selective and panel composition varies.

These source terms apply to their respective datasets. OpenHealth's own licensing is unchanged.

## Reproduce the build

The first `npm run generate` downloads roughly 97 MB of unmodified HPO and Mondo release files. [releases.ts](../scripts/releases.ts) pins URLs and checks SHA-256 digests on every use. The ignored `.clinical-cache/` allows subsequent builds offline after dependency installation. Keep raw releases and generated clinical JSON out of Git. The deployment includes the generated API. For a refresh, verify release terms, digests, mappings, evidence exclusions and coverage changes before publishing.

Routine builds verify the digest of the committed DisMech extract. To reproduce it separately, use `node scripts/dismech.ts` with `unzip` available. The script verifies the release archive before extraction. Rows contain DOID, HPO ID, Mondo ID, disorder filename, one-based phenotype index and PMID, separated by tabs. Review changes before updating the digest in `scripts/additional.ts`.
