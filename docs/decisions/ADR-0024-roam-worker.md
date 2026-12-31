# ADR-0024 — Experimental Roam worker

Accepted for the two-role proof of concept.

## Context

Testing assignment before the first model request and enforcing skill loads requires
code in the session worker. Portable definitions alone cannot observe these calls.

## Decision

Limit the runtime exception to plugins/pi-roam. Within that directory ADR-0008,
ADR-0009 and ADR-0012 permit a versioned JSON configuration, a TypeScript compiler
for catalog resources, SDK dependencies and a worker. Keep the shared Markdown,
Pi assignments, installation scripts and dependency-free core tests independent.
Use the native session worker and a fresh conversation per role. No workflow engine.

## Consequences

The parent controls names and grants. Only demonstrate this with a trusted parent.
The loader checks the live conversation row on every call. Shared files and messages
remain separate channels. Generated packages include private instructions. Keep them
outside native skill discovery and out of version control. Production use needs
independent identity, permissions and runtime evidence.
