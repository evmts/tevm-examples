# Rules

Uphill writes these rules from each metric's `description`. Write code that meets them. `uphill` scores each metric against its target, and `uphill --compare HEAD --compact` lists what a change made worse.

## Example integration quality

Production source reviews and published-package consumer checks.

- Keep the reviewed source inventory in SAFETY.md current.
- Every example must satisfy the manifest, configuration, README, and root-script checks.
