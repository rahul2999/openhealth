# Contributing to OpenHealth

Start with the [code of conduct](CODE_OF_CONDUCT.md) and [medical scope](docs/DISCLAIMER.md). Use synthetic examples. Keep patient information, personal lab results, credentials and private correspondence out of issues, commits and screenshots.

## Set up

Fork the repository, clone your fork and create a branch. Use Node.js 24.14.1 or later.

```sh
npm ci
npm run dev
```

The development server prints its local URL. Restart it after changing YAML. See [architecture](docs/ARCHITECTURE.md) for the build sequence.

## Add or correct a record

1. Search names and aliases for an existing record. Keep its ID stable when correcting a label.
2. Identify a primary guideline or authoritative health reference. Add a file to [references](data/references/) if needed. Write an original summary and check reuse permissions for any material you include.
3. Follow the [field guide](data/README.md). Define symptom and test associations on conditions. Define measurement-to-test links on biomarkers. Cite evidence for each new link in the pull request. If a relationship is uncertain, explain the uncertainty instead of filling a field by inference.
4. Keep the review status set to `draft`. A successful build only verifies the data structure and relationships.

## Verify and submit

```sh
npm test
git status --short
git diff -- public/api/v1
```

Review the generated files, including new untracked records. Commit the YAML and generated JSON together. For UI changes, check keyboard navigation and narrow screens. For behavior changes, add a test covering the expected outcome and a failure case.

Open a pull request against `main`. Describe the change, how you tested it, any limitations and any effect on existing API consumers. For sensitive reports, follow [security reporting](SECURITY.md).
