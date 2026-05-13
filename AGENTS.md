APM_RULES {
## Version Control
- Base branch: main.
- Branch naming convention: type/short-description.
- Commit message convention: type: concise description.
- Allowed commit types: feat, fix, refactor, docs, test, chore.
- Manager coordinates merge of completed feature branches back to base branch.

## Documentation Accuracy
- Document only behavior and features that currently exist in the codebase.
- Do not include intended, planned, or aspirational features.
- Use repository sources as authority for factual claims:
	- Environment variables from .env.example.
	- Package versions from package.json files.
	- Runtime behavior from compose files, Dockerfiles, and active configuration files.

## Documentation Structure
- For this project's README rewrites and creations, apply the shared section template in this order when sections are applicable: Overview, Stack, Features, Prerequisites, Configuration, Run Standalone, Run in Docker, Environment Variables.
- Keep component documentation self-contained so each component README can be used independently.
- Keep root-level documentation orientation-focused and move operational command catalogs into dedicated runbook files when the plan requires a split.

## Naming and Consistency
- Use approved project naming consistently across documentation artifacts.
- Keep terminology consistent across all docs for services, ports, routes, and environment variable names.
- Do not rename runtime variables, scripts, or command flags in documentation examples.

## Link and Reference Integrity
- Use workspace-relative markdown links for repository documents.
- Before finalizing changes, verify that new or updated links resolve to existing paths.
- Remove or update stale references when source documents are migrated or deleted.

## Migration and Cleanup Safety
- Migrate required content into its destination artifact before deleting legacy documentation sources.
- Perform cleanup only after replacement artifacts are created and verified.
- If a directory becomes empty after planned deletions, remove it only when it has no remaining in-scope files.

## Quality and Review Readiness
- Keep command examples copy-paste-ready and aligned with repository scripts and compose configurations.
- Prefer concise, scannable markdown structure (tables where useful, clear headings, minimal redundancy).
- Ensure each edited artifact is review-ready on first pass: complete sections, no placeholders, and no contradictory statements.
}
