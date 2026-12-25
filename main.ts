import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ENTRY_DIR: string = dirname(fileURLToPath(import.meta.url));
const ASSET_FILENAME = 'innocent-dog.jpg';
const OUTPUT_FILENAME = 'entry.png';
const MAX_GATE_BYTES = 1_048_576;
const EXPECTED_BYTES = 274_800;
const EXPECTED_SHA256 = '025b78bd1c30a917a585d8484c6df786a456954e881b610d6d1c4b444594594e';

function resolveOutputDir(): string {
  const configured = process.env.MAKEFUN_OUTPUT_DIR;
  if (configured && configured.trim().length > 0) {
    return configured.trim();
  }
  return '/output';
}

function assertValidJpeg(bytes: Buffer): void {
  if (bytes.length === 0 || bytes.length > MAX_GATE_BYTES) {
    throw new Error(`Asset byte size ${bytes.length} exceeds 1 MiB gate limit`);
  }
  const hasJpegSoi = bytes.length >= 2 && bytes[0] === 0xff && bytes[1] === 0xd8;
  const hasJpegEoi = bytes.length >= 2 && bytes[bytes.length - 2] === 0xff && bytes[bytes.length - 1] === 0xd9;
  if (!hasJpegSoi || !hasJpegEoi) {
    throw new Error('Asset is not a complete JPEG image');
  }
  if (bytes.length !== EXPECTED_BYTES) {
    throw new Error(`Unexpected asset size: got ${bytes.length}, expected ${EXPECTED_BYTES}`);
  }
  const digest = createHash('sha256').update(bytes).digest('hex');
  if (digest !== EXPECTED_SHA256) {
    throw new Error(`Asset SHA-256 mismatch: got ${digest}, expected ${EXPECTED_SHA256}`);
  }
}

function main(): void {
  const sourcePath = join(ENTRY_DIR, ASSET_FILENAME);
  const outputDir = resolveOutputDir();
  const targetPath = join(outputDir, OUTPUT_FILENAME);

  const imageBytes = readFileSync(sourcePath);
  assertValidJpeg(imageBytes);

  mkdirSync(outputDir, { recursive: true });
  writeFileSync(targetPath, imageBytes);

  const written = statSync(targetPath).size;
  if (written !== imageBytes.length) {
    throw new Error(`Short write to ${targetPath}: wrote ${written} of ${imageBytes.length} bytes`);
  }
  const writtenDigest = createHash('sha256').update(readFileSync(targetPath)).digest('hex');
  if (writtenDigest !== EXPECTED_SHA256) {
    throw new Error(`Output verification failed for ${targetPath}: got ${writtenDigest}`);
  }
}

main();
