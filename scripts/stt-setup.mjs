// Downloads the int8 Gipformer streaming model (CC BY-NC 4.0) from Hugging Face.
import { createWriteStream, existsSync, mkdirSync, renameSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
if (existsSync(join(root, '.env'))) process.loadEnvFile(join(root, '.env'));

const repo = 'g-group-ai-lab/gipformer1.5-68M-rnnt-streaming';
const dir = process.env.STT_MODEL_DIR || join(root, 'models', 'gipformer1.5-68M-rnnt-streaming');
const files = ['tokens.txt', 'decoder.int8.onnx', 'joiner.int8.onnx', 'encoder.int8.onnx'];

mkdirSync(dir, { recursive: true });
for (const file of files) {
  const target = join(dir, file);
  if (existsSync(target)) {
    console.log(`Already present: ${file}`);
    continue;
  }
  console.log(`Downloading ${file}...`);
  const response = await fetch(`https://huggingface.co/${repo}/resolve/main/${file}`);
  if (!response.ok || !response.body) throw new Error(`Could not download ${file}: HTTP ${response.status}`);
  const partial = `${target}.part`;
  try {
    await pipeline(Readable.fromWeb(response.body), createWriteStream(partial));
    renameSync(partial, target);
  } catch (error) {
    rmSync(partial, { force: true });
    throw error;
  }
}
console.log(`Speech model ready in ${dir}`);
console.log('License: CC BY-NC 4.0 (non-commercial use only), G-Group AI Lab.');
