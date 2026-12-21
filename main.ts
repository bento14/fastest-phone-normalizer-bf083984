// Entry point. The work lives in run.mjs: Node strips types from
// main.ts at every start, and that cost grows with the file, so
// this file stays a single import (the reference is kept so too).
import "./run.mjs";
