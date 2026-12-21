// Fastest Phone Normalizer: one pass over the input bytes, no strings
// per line, answers written into a preallocated output buffer.
// Implements the seven steps and the 46 calling codes from the brief.
import { readdirSync, readFileSync, writeFileSync } from "node:fs";

// Calling-code table: [code, trunk 0?, national lengths].
// Encoded into lookup arrays: bit L set = length L allowed,
// bit 20 set = trunk prefix 0 is dropped after the code.
const TABLE = [
  [1, 0, [10]], [20, 1, [8, 9, 10]], [27, 1, [9]], [30, 0, [10]],
  [31, 1, [9]], [32, 1, [8, 9]], [33, 1, [9]], [34, 0, [9]],
  [39, 0, [6, 7, 8, 9, 10, 11]], [40, 1, [9]], [41, 1, [9]],
  [44, 1, [9, 10]], [45, 0, [8]], [46, 1, [7, 8, 9]], [47, 0, [8]],
  [48, 0, [9]], [49, 1, [6, 7, 8, 9, 10, 11]], [51, 1, [8, 9]],
  [52, 0, [10]], [55, 1, [10, 11]], [56, 0, [9]], [60, 1, [8, 9, 10]],
  [61, 1, [9]], [64, 1, [8, 9, 10]], [65, 0, [8]], [66, 1, [8, 9]],
  [81, 1, [9, 10]], [82, 1, [8, 9, 10]], [84, 1, [9, 10]],
  [86, 1, [10, 11]], [90, 1, [10]], [91, 1, [10]], [92, 1, [9, 10]],
  [94, 1, [9]], [212, 1, [9]], [234, 1, [8, 10]], [254, 1, [9]],
  [351, 0, [9]], [353, 1, [7, 8, 9]], [380, 1, [9]], [420, 0, [9]],
  [852, 0, [8]], [886, 1, [8, 9]], [966, 1, [9]], [971, 1, [8, 9]],
  [972, 1, [8, 9]],
];
const TWO = new Int32Array(100);
const THREE = new Int32Array(1000);
let ONE = 0;
for (let i = 0; i < TABLE.length; i++) {
  const row = TABLE[i];
  let info = row[1] ? 1 << 20 : 0;
  const lengths = row[2];
  for (let j = 0; j < lengths.length; j++) info |= 1 << lengths[j];
  if (row[0] < 10) ONE = info;
  else if (row[0] < 100) TWO[row[0]] = info;
  else THREE[row[0]] = info;
}
// "extension" as lower-case byte values, for the marker check.
const EXTENSION = [101, 120, 116, 101, 110, 115, 105, 111, 110];

const inDir = process.env.MAKEFUN_INPUT_DIR || "/input";
const outDir = process.env.MAKEFUN_OUTPUT_DIR || "/output";
const name = readdirSync(inDir)[0];
const buf = readFileSync(inDir + "/" + name);
const n = buf.length;
const out = Buffer.allocUnsafe(n * 2 + 64);
const digits = new Uint8Array(80);
let o = 0;
let s = 0;

while (s < n) {
  // One line: s..e, e at LF (or end of file), CR before LF dropped.
  let e = s;
  while (e < n && buf[e] !== 10) e++;
  let end = e;
  if (end > s && buf[end - 1] === 13) end--;
  const next = e + 1;

  // Step 1: extension tail starting at the first letter or #.
  let numEnd = end;
  let ok = true;
  let t = s;
  while (t < end) {
    const c = buf[t];
    if (c === 35 || (c >= 65 && c <= 90) || (c >= 97 && c <= 122)) break;
    t++;
  }
  if (t < end) {
    numEnd = t;
    const c0 = buf[t] | 32; // lower-case letter, # stays 35|32=35
    let p = t;
    if (buf[t] === 35) {
      p = t + 1;
    } else if (c0 === 120) { // x
      p = t + 1;
    } else if (c0 === 101) { // e: ext, ext. or extension
      let k = 0;
      while (k < 9 && t + k < end && (buf[t + k] | 32) === EXTENSION[k]) k++;
      if (k === 9) {
        p = t + 9;
      } else if (k >= 3) {
        p = t + 3;
        if (p < end && buf[p] === 46) p++; // the dot of ext.
      } else {
        ok = false;
      }
    } else {
      ok = false;
    }
    if (ok) {
      while (p < end && (buf[p] === 32 || buf[p] === 9)) p++;
      let extDigits = 0;
      while (p < end && buf[p] >= 48 && buf[p] <= 57) { p++; extDigits++; }
      while (p < end && (buf[p] === 32 || buf[p] === 9)) p++;
      if (extDigits < 1 || extDigits > 6 || p !== end) ok = false;
    }
  }

  // Step 2: collect digits, validate characters and the single +.
  let dc = 0;
  let plus = false;
  if (ok) {
    for (let i = s; i < numEnd; i++) {
      const c = buf[i];
      if (c >= 48 && c <= 57) {
        digits[dc++] = c - 48;
      } else if (c === 43) { // +
        if (plus || dc > 0) { ok = false; break; }
        plus = true;
      } else if (c === 32 || c === 9 || c === 45 || c === 46 ||
                 c === 47 || c === 40 || c === 41) {
        // noise: space tab hyphen dot slash brackets
      } else {
        ok = false; break;
      }
    }
    if (dc === 0) ok = false;
  }

  let start = 0;      // first digit of the calling code
  let codeLen = 0;
  let natStart = 0;   // first digit of the national number
  let nanp = false;   // ten bare digits: answer is +1 then all ten
  if (ok) {
    // Step 3: international prefix, first fitting case wins.
    if (plus) {
      start = 0;
    } else if (digits[0] === 0 && digits[1] === 0) {
      start = 2;
    } else if (digits[0] === 0 && digits[1] === 1 && digits[2] === 1) {
      start = 3;
    } else if (digits[0] === 0) {
      ok = false;
    } else if (dc === 10 && digits[0] >= 2) {
      nanp = true;
    } else {
      start = 0;
    }
  }
  if (ok && !nanp) {
    // Step 4: calling code (no code begins with another).
    let info = 0;
    let code = 0;
    const rest = dc - start;
    if (rest >= 1 && digits[start] === 1) {
      code = 1; codeLen = 1; info = ONE;
    } else if (rest >= 2 && TWO[digits[start] * 10 + digits[start + 1]] !== 0) {
      code = digits[start] * 10 + digits[start + 1];
      codeLen = 2; info = TWO[code];
    } else if (rest >= 3) {
      code = digits[start] * 100 + digits[start + 1] * 10 + digits[start + 2];
      codeLen = 3; info = THREE[code];
    }
    if (info === 0) {
      ok = false;
    } else {
      // Step 5: drop one trunk 0 where the table gives one.
      natStart = start + codeLen;
      if ((info & (1 << 20)) !== 0 && digits[natStart] === 0) natStart++;
      // Step 6: length and first digit of the national number.
      const natLen = dc - natStart;
      // Lengths run 6..11; the bound also keeps the bit test exact
      // for a national part of 32+ digits, where 1 << natLen wraps.
      if (natLen < 6 || natLen > 11 || (info & (1 << natLen)) === 0) ok = false;
      else if (code === 1 && digits[natStart] < 2) ok = false;
      else if (code !== 39 && digits[natStart] === 0) ok = false;
    }
  }

  // Step 7: write the answer.
  if (!ok) {
    out[o++] = 73; out[o++] = 78; out[o++] = 86; out[o++] = 65;
    out[o++] = 76; out[o++] = 73; out[o++] = 68; out[o++] = 10;
  } else if (nanp) {
    out[o++] = 43; out[o++] = 49;
    for (let i = 0; i < 10; i++) out[o++] = digits[i] + 48;
    out[o++] = 10;
  } else {
    out[o++] = 43;
    for (let i = start; i < start + codeLen; i++) out[o++] = digits[i] + 48;
    for (let i = natStart; i < dc; i++) out[o++] = digits[i] + 48;
    out[o++] = 10;
  }
  s = next;
}

writeFileSync(outDir + "/" + name.replace(/\.in$/, ".out"), out.subarray(0, o));
