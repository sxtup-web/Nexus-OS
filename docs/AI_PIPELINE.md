# AI Pipeline

Nexus Studio uses locally hosted LLMs to preserve privacy and reduce API costs.

## Ollama Integration
The `brain` microservice depends on Ollama (configured via `OLLAMA_URL` and `OLLAMA_MODEL` in the settings).

## Flow
1. **Transcription**: The `prep` microservice extracts audio and transcribes it (currently simulated or handled by simpler tools, but prepared for Whisper).
2. **Analysis**: The `brain` microservice sends the transcript, the video `niche`, and system prompts to Ollama.
3. **Scoring**: Ollama replies with a JSON structure containing:
   - `viral_score` (0-100)
   - `title`
   - `description`
   - `hashtags`
   - `reasoning`
4. **Persistence**: The Node.js backend saves this output to the `Clip` record in Postgres, making it visible in Curator Studio.
