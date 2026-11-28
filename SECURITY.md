# Security policy

Loom is pre-alpha. The runtime does not exist yet, so the main risks today are in the specification, the CI configuration and the agent settings in this repository.

## Reporting a vulnerability

Do not open a public issue.

Use GitHub's private vulnerability reporting: on the repository page, open the **Security** tab and choose **Report a vulnerability**. If that option is not available yet, contact the maintainer privately through the email on their GitHub profile.

Please include what you found, how to reproduce it, and what you think the impact is.

## What to expect

This is a small, early project. We aim to acknowledge a report within 5 working days and to tell you what we plan to do about it. These are goals, not guarantees.

## Scope

In scope: the schemas and specification, files under `.github/` and `.claude/`, the factory definitions under `factories/`, and anything that could leak a secret or let an untrusted contributor run code with maintainer rights.

Out of scope: social engineering, and issues in third-party services we depend on, which should go to their own maintainers.

## Secrets

Never put keys, tokens or credentials in issues, pull requests or files. If you find one committed here, report it privately and rotate it.
