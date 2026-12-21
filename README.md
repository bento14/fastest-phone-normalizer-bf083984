# Fastest Phone Normalizer

Node.js 22 program for the make.fun bounty of the same name. It reads
the one file in the input directory (`MAKEFUN_INPUT_DIR`, else
`/input`), normalizes each messy phone number line to E.164 (or
`INVALID`) by the brief's seven steps over its 46 calling codes, and
writes the answers to the matching `.out` file in the output
directory (`MAKEFUN_OUTPUT_DIR`, else `/output`).

`main.ts` is a one-line import of `run.mjs`: Node strips types from
`main.ts` at every start and that cost grows with the file, so the
work lives in the `.mjs` file. `run.mjs` makes one pass over the
input bytes with no per-line strings, collects each line's digits
into a small typed array, looks the calling code up in precomputed
tables (trunk flag + allowed-length bitmask), and writes answers
into a preallocated output buffer.

Verified byte-exact against all four public examples, including the
52,000-line practice test.
