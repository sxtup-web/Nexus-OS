# Microservices

Nexus Studio delegates heavy processing to containerized Python microservices.

## 1. Worker (Port 8000)
- **Role**: Downloads raw YouTube videos using `yt-dlp` and cuts them into vertical clips using `ffmpeg`.
- **Endpoints**:
  - `/download`: Downloads source video to `/shared`.
  - `/generate-clips`: Creates segmented `.mp4` chunks based on parameters.

## 2. Prep (Port 8001)
- **Role**: Normalizes audio and prepares the clip's metadata.
- **Endpoints**:
  - `/prep-clip`: Extracts audio, transcribes, and normalizes.

## 3. Brain (Port 8002)
- **Role**: LLM-based reasoning for viral scoring and script generation.
- **Endpoints**:
  - `/generate-script`: Communicates with Ollama to evaluate the transcript and generate TikTok-style copy.

## Integration
The Node.js backend (`worker.ts`) orchestrates HTTP requests to these microservices sequentially per clip. Errors are caught, formatted, and stored in the database.
