#!/usr/bin/env node

import ffmpeg from "fluent-ffmpeg";
import fs from "fs";
import path from "path";
import os from "os";
import { execSync } from "child_process";
import { fileURLToPath } from "url";
import { program } from "commander";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// Resolve paths BEFORE importing whisper-node (it changes cwd)
const cwd = process.cwd();

// Convert "00:00:00.170" to seconds
function parseTimestamp(ts) {
  const [h, m, s] = ts.split(":");
  return parseFloat(h) * 3600 + parseFloat(m) * 60 + parseFloat(s);
}

program
  .name("mp3-to-segments")
  .description("Split MP3 files into segments with speech-to-text transcription")
  .argument("<input>", "Input MP3 file")
  .option("-m, --model <name>", "Whisper model name", "medium")
  .option("-l, --language <code>", "Language code", "ja")
  .option("-o, --output <dir>", "Output directory")
  .parse();

const inputFile = path.resolve(cwd, program.args[0]);
const options = program.opts();

if (!fs.existsSync(inputFile)) {
  console.error(`File not found: ${inputFile}`);
  process.exit(1);
}

const baseName = path.basename(inputFile, path.extname(inputFile));
const outputDir = options.output || path.join(path.dirname(inputFile), `${baseName}_segments`);

if (!fs.existsSync(outputDir)) {
  fs.mkdirSync(outputDir, { recursive: true });
}

// Convert to wav 16kHz for whisper
const tempWav = path.resolve(os.tmpdir(), `${baseName}_${Date.now()}.wav`);

console.log("Converting to wav 16kHz...");

await new Promise((resolve, reject) => {
  ffmpeg(inputFile)
    .audioFrequency(16000)
    .audioChannels(1)
    .format("wav")
    .output(tempWav)
    .on("end", resolve)
    .on("error", reject)
    .run();
});

console.log("Transcribing...");

// Check if model exists, download if not
const modelNames = {
  tiny: "ggml-tiny.bin",
  "tiny.en": "ggml-tiny.en.bin",
  base: "ggml-base.bin",
  "base.en": "ggml-base.en.bin",
  small: "ggml-small.bin",
  "small.en": "ggml-small.en.bin",
  medium: "ggml-medium.bin",
  "medium.en": "ggml-medium.en.bin",
  "large-v1": "ggml-large-v1.bin",
  large: "ggml-large.bin",
};

const whisperCppPath = path.join(__dirname, "node_modules/whisper-node/lib/whisper.cpp");
const modelsPath = path.join(whisperCppPath, "models");
const modelFile = path.join(modelsPath, modelNames[options.model] || `ggml-${options.model}.bin`);

if (!fs.existsSync(modelFile)) {
  console.log(`Model '${options.model}' not found. Downloading...`);
  const scriptPath = path.join(modelsPath, "download-ggml-model.sh");
  execSync(`bash "${scriptPath}" ${options.model}`, {
    cwd: modelsPath,
    stdio: "inherit",
  });
}

// Dynamic import to avoid cwd change at module load
const { whisper } = await import("whisper-node");

const result = await whisper(tempWav, {
  modelName: options.model,
  whisperOptions: {
    language: options.language,
  },
});

// Clean up temp file
fs.unlinkSync(tempWav);

// Save whisper result for debugging
const resultFile = path.join(outputDir, "whisper_result.json");
fs.writeFileSync(resultFile, JSON.stringify(result, null, 2), "utf-8");
console.log(`Whisper result saved to: ${resultFile}`);

console.log(`${result.length} segments detected`);

const transcriptLines = [];

for (let i = 0; i < result.length; i++) {
  const segment = result[i];
  const start = parseTimestamp(segment.start);
  const end = parseTimestamp(segment.end);
  const speech = segment.speech;
  const duration = end - start;
  const outputFile = path.join(outputDir, `${String(i + 1).padStart(3, "0")}.mp3`);

  await new Promise((resolve, reject) => {
    ffmpeg(inputFile)
      .setStartTime(start)
      .setDuration(duration)
      .output(outputFile)
      .on("end", resolve)
      .on("error", reject)
      .run();
  });

  transcriptLines.push(`${String(i + 1).padStart(3, "0")}\t${start}\t${end}\t${speech}`);
}

const transcriptFile = path.join(outputDir, "transcript.txt");
fs.writeFileSync(transcriptFile, transcriptLines.join("\n"), "utf-8");

console.log(`\nDone! Output: ${outputDir}`);
