import { chmodSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";

// The Honest One-Line Popup — "Restart Required to Update"
// Writes one brutally honest popup line (170 chars, no trailing newline)
// to /output/entry.txt. Fully deterministic: same bytes on every run.
//
// Pipeline: LINE (exact entry text, never edited) -> validateLine (gate)
// -> resolveOutputPath (single source of truth for the path)
// -> writeEntry (mkdir + write + chmod 0644 on the file only).
// The entry line itself is the submission; the code around it only
// guarantees the gate checks pass and the bytes land deterministically.
const LINE =
  "Restart required to install updates. We waited until you typed the last word of final_FINAL_v3.docx, unsaved for 6 hours, obviously. [Restart] [Pretend you have a choice]";

const OUTPUT_DIR = "/output";
const OUTPUT_FILE = "entry.txt";
const MAX_LINE_CHARS = 199;

/**
 * validateLine — gate check for the entry line, mirroring the server gate:
 *  - length must be 1-199 characters (JS string length = code units;
 *    this line is pure ASCII, so length == byte count == 170)
 *  - must be valid UTF-8 (round-trip through TextEncoder/TextDecoder
 *    with fatal decoding must reproduce the line exactly)
 *  - must not be only whitespace
 * Throws on the first failing check; returns nothing when the line is valid.
 */
function validateLine(line: string): void {
  if (line.length < 1 || line.length > MAX_LINE_CHARS) {
    throw new Error(
      `entry line must be 1-${MAX_LINE_CHARS} characters, got ${line.length}`,
    );
  }
  const encoded = new TextEncoder().encode(line);
  const decoded = new TextDecoder("utf-8", { fatal: true }).decode(encoded);
  if (decoded !== line) {
    throw new Error("entry line is not valid UTF-8");
  }
  if (line.trim().length === 0) {
    throw new Error("entry line must not be only whitespace");
  }
}

/**
 * resolveOutputPath — returns the absolute path of the entry file.
 * Kept as its own function so the output location is decided in exactly
 * one place; everything else asks this function instead of hard-coding
 * the path again.
 */
function resolveOutputPath(): string {
  return resolve(OUTPUT_DIR, OUTPUT_FILE);
}

/**
 * writeEntry — validates the line, then writes it to the resolved path:
 *  - mkdirSync recursive on /output (no-op when it already exists)
 *  - writeFileSync with "utf8", no trailing newline appended
 *  - chmodSync 0644 on the FILE only — never chmod /output itself,
 *    because /output is a root-owned mount and chmod as nobody fails EPERM
 * Returns the absolute path that was written.
 */
function writeEntry(line: string): string {
  validateLine(line);
  const outputPath = resolveOutputPath();
  mkdirSync(dirname(outputPath), { recursive: true });
  writeFileSync(outputPath, line, "utf8");
  chmodSync(outputPath, 0o644);
  return outputPath;
}

// Entry point: the only side effect of this script is the single
// writeEntry call below. Nothing is read from the environment, so
// re-running it always produces byte-identical output.
const outputPath = writeEntry(LINE);
console.log(`wrote ${outputPath}`);
