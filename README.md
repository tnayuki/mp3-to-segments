# mp3-to-segments

Split MP3 files into segments with speech-to-text transcription using Whisper.

## Usage

```bash
npx github:tnayuki/mp3-to-segments input.mp3
```

### Options

- `-m, --model <name>` - Whisper model name (default: `medium`)
- `-l, --language <code>` - Language code (default: `ja`)
- `-o, --output <dir>` - Output directory

### Examples

```bash
# Basic usage (Japanese)
npx github:tnayuki/mp3-to-segments podcast.mp3

# English with small model
npx github:tnayuki/mp3-to-segments speech.mp3 -m small -l en

# Custom output directory
npx github:tnayuki/mp3-to-segments audio.mp3 -o ./output
```

## Output

Creates a directory `{filename}_segments/` containing:

- `001.mp3`, `002.mp3`, ... - Audio segments
- `transcript.txt` - Tab-separated transcript (index, start, end, text)
- `whisper_result.json` - Raw Whisper output

## Requirements

- Node.js 18+
- ffmpeg (installed on system)

## Models

| Model    | Disk   | RAM     |
|----------|--------|---------|
| tiny     | 75 MB  | ~390 MB |
| base     | 142 MB | ~500 MB |
| small    | 466 MB | ~1.0 GB |
| medium   | 1.5 GB | ~2.6 GB |
| large    | 2.9 GB | ~4.7 GB |

Models are automatically downloaded on first use.
