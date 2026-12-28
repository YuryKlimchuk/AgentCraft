---
name: implementation-slices
description: Turns an approved implementation task into small, independently verifiable changes that follow the repository's conventions. Use when starting a change or deciding whether a proposed edit belongs in scope.
---

# Implementation slices

## Method

1. Identify the approved task, the behaviour it changes, and the evidence that will
   demonstrate it. If the task or the approved design is unclear, surface the specific
   ambiguity rather than making an architectural choice.
2. Trace the existing entry point to the code that owns the behaviour and the nearest
   tests. Check a comparable implementation for naming, boundaries, and error handling.
   Read only as far as needed to explain the planned edit.
3. Choose the smallest coherent change with a checkable result. Include the relevant
   tests and any directly affected API documentation in that slice. Do not leave an
   intermediate state that invalidates a contract the slice is expected to preserve.
4. After the slice, run its focused check and inspect the diff. Confirm that each file
   changed serves the approved task, that unrelated work remains intact, and that no
   temporary diagnostics or generated noise were included.
5. Record the task reference, changed paths, and verification result. If you discover
   unrelated drift or a new design decision, report it separately; don't silently fold it
   into the slice.

## Example

If an approved task adds an explicit empty-state response, change the existing response
path and add a focused assertion for the empty case. Reworking the surrounding module or
renaming its public API is not part of that slice unless the approved design requires it.
