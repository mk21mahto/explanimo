// Installs the free Kokoro voice in data/voice: npm run voice:setup
// It downloads about 420 MB once and needs Python 3.10 to 3.14. What is already there is not downloaded again.
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { createReadStream, createWriteStream, existsSync, mkdirSync, renameSync } from "node:fs";
import path from "node:path";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { dataFolder } from "../packages/shared/src/files.ts";

const release = "https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.1";
// The checksums are the ones GitHub shows for this release.
const files = {
  "kokoro-v1.0.onnx": "beb0d1848dee9a49da392cc3df26958d46cfa35d321edf434f52949153f0df3a",
  "voices-v1.0.bin": "bca610b8308e8d99f32e6fe4197e7ec01679264efed0cac9140fe9c29f1fbf7d",
};
const folder = path.join(dataFolder(), "voice");
mkdirSync(folder, { recursive: true });

async function checksum(file: string) {
  const hash = createHash("sha256");
  await pipeline(createReadStream(file), hash);
  return hash.digest("hex");
}
function run(command: string, args: string[]) {
  const { status, error } = spawnSync(command, args, { stdio: "inherit" });
  if (error || status !== 0) throw new Error(`${path.basename(command)} did not work${error ? `: ${error.message}` : ""}`);
}

for (const [name, expected] of Object.entries(files)) {
  const file = path.join(folder, name), part = `${file}.part`;
  if (existsSync(file) && (await checksum(file)) === expected) {
    console.log(`${name} is already there.`);
    continue;
  }
  console.log(`Downloading ${name}`);
  const answer = await fetch(`${release}/${name}`);
  if (!answer.ok || !answer.body) throw new Error(`GitHub answered ${answer.status} for ${name}`);
  await pipeline(Readable.fromWeb(answer.body as Parameters<typeof Readable.fromWeb>[0]), createWriteStream(part));
  if ((await checksum(part)) !== expected) throw new Error(`${name} arrived damaged. Run this command again.`);
  renameSync(part, file);
}

const environment = path.join(folder, "python"), python = path.join(environment, "bin", "python");
if (!existsSync(python)) run("python3", ["-m", "venv", environment]);
run(python, ["-m", "pip", "install", "--quiet", "--disable-pip-version-check", "-r", path.join(import.meta.dirname, "../apps/worker/python/requirements.txt")]);
run(python, ["-c", "import kokoro_onnx"]);
console.log("The voice is ready.");
