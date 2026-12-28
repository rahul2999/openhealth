# Biomarkers

Each file describes one laboratory measurement, calculated estimate or qualitative finding. The `tests` array points to the blood tests or panels associated with that finding. For example, [creatinine](creatinine.yaml) connects a standalone assay, the eGFR calculation and the [comprehensive metabolic panel](../tests/cmp.yaml).

The build creates the reverse `biomarkers` array on each test. Links can be partial. Individual laboratories use different methods and reference intervals. No personal ranges or interpretation rules are provided.
