---
name: ddd-context-contracts
description: Places an approved domain change in the context that owns its vocabulary, rules, and state. Use when implementing a use case that crosses feature boundaries or exposes a domain contract.
---

# DDD context contracts

1. **Start with the business language.** Read the approved requirement and trace one
   existing use case. Identify the context that owns the state and rule, what the
   caller needs, and how each context describes the concept. Shared spelling is not
   proof of shared meaning. Name supporting boundaries honestly: a channel, renderer, or
   infrastructure module is not automatically a separate business context.
2. **Call the owner.** A use case in the owning context coordinates a domain operation.
   The consuming context calls its public command or query, or consumes an agreed event.
   Translate types at the boundary when the caller uses a different model. Prefer typed
   identifiers over passing foreign domain entities or persistence objects across it.
3. **Expose the minimum contract.** Use a command for requested behaviour and a result,
   query view, or business fact for what the caller needs to know. Keep DTOs deliberate
   and stable. Do not let a caller reach into another context's internals or make two
   contexts depend on each other merely to share a type. Put something in shared code
   only if its meaning and ownership really are shared.
4. **Verify the boundary.** Check the target's module dependency tests and the contract
   tests that cover the new interaction. If ownership, direction, or consistency between
   contexts needs a new design decision, surface the conflict before changing the model.

**English Tutor example:** Exercise needs vocabulary, but Dictionary owns the word model.
Use the published Dictionary API to obtain the allowed word data, then interpret it
within Exercise. Do not import a Dictionary aggregate or persistence mapper to assemble
an exercise.
