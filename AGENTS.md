# AGENTS.md

This file provides guidance to AI coding agents when working with code in this repository.

## Repository Overview

WalletConnect's shared GitHub Actions and reusable workflows for infrastructure, deployments, and AI agents.

## Development Commands

### Pre-commit Hooks
```bash
pre-commit install        # Install hooks
pre-commit run --all-files # Run all checks
```

## Architecture

### Directory Structure

- **actions/** - High-level composite actions (deploy-terraform, deploy-ecs, plan-terraform)
- **terraform/** - Terraform primitives (init, plan, apply, validate, select-workspace, check-fmt)
- **aws/** - AWS-specific actions (ECS deploy/task-image, Grafana key management, ECR image lookup)
- **github/** - GitHub utilities (paths-filter, branch-name, release versioning, CTA assistant, merged-pr-labels, break-glass verify-proof/lint-signers — see `github/break-glass/README.md`)
- **claude/** - AI actions
  - **agent/** - `@claude` mentions
  - **terraform-plan-review/** - Terraform plan analysis
- **deploy-window/** - Deploy timing controls
- **incident-io/** - incident.io HTTP alert events (fire/resolve); used by the break-glass workflows to page a P1

### Workflows

- `.github/workflows/claude.yml` - General AI agent invocation (@claude mentions, excluding @claude review)
- `.github/workflows/test-break-glass.yml` - CI for the break-glass scripts (`github/break-glass/tests`)

## Key Conventions

### Composite Actions
- All actions use `using: composite` with bash steps
- Inputs: kebab-case naming
- Outputs: written via `>> $GITHUB_OUTPUT`
- Use `working-directory` field over `cd` in scripts
- `$GITHUB_ENV`/`$GITHUB_OUTPUT` multiline syntax (`{name}<<{delimiter}`) is GitHub Actions-specific, NOT bash heredoc. Quoted delimiters like `<<'EOF'` are invalid — always use plain `<<EOF`

### Terraform Usage
- Set environment via `TF_WORKSPACE` env var
- Run non-interactively with `-no-color` and `TF_INPUT=0`
- Apply with `-auto-approve`
- Var files located at `vars/{environment}.tfvars`

### AWS Usage
- Configure credentials with `aws-actions/configure-aws-credentials@v4`
- Always require explicit region input
- Grafana: temporary keys with short TTL, cleanup via `always()` condition

### Security
- Mask sensitive values with `::add-mask::`
- External domains limited to: reown.com, walletconnect.com, walletconnect.org
- Cleanup temporary credentials/keys in `always()` steps

### Action References
- Consumers should pin to full 40-char commit SHA, not branch names
- Internal action refs use `@master` for this repo

### Break-glass (`github/break-glass/`)
- Runbook and the contract each consumer repo implements: `github/break-glass/README.md`. Read it before changing any of these actions; `rs-relay` and `pay-core` depend on the proof format (`{"payload":"<JSON object as a string>","sig":"<SSHSIG body>"}`, signed over the exact payload bytes, no trailing newline, namespace `break-glass`), on `verify-proof` checking only `aud` (= `github.repository`, case-insensitive) and `iat` (at most `max-age` old) and passing every other payload field through unchecked, and on `verify-proof` rejecting every key type that is not `sk-` (FIDO2) and every signature without the FIDO2 touch flag (`ssh-keygen -Y verify` checks neither). Keep these invariants; what the other fields mean is each consumer's decision. Consumers call `verify-proof` as the first step of every job that deploys, never in a separate job: a single job of an old run can be re-run without its `needs`.
- `break-glass-sign.py` must stay in step with `verify-proof`: same proof format, same namespace, `aud`/`iat` set by the helper. It makes no GitHub calls. Both, and `lint-signers`, are Python 3.9+ with the standard library only, in separate files (no Python inline in YAML); run `python3 -m unittest discover -s github/break-glass/tests` after changing them.
- The signers file lives in each consumer repo (`.github/break-glass-signers`, `allowed_signers` format, GitHub login as principal), never here.
- `aws/ecr/image-exists` uses `BatchGetImage` on purpose: push credentials have it, `DescribeImages` is a separate permission.
