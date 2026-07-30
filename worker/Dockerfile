FROM python:3.11-slim
RUN apt-get update && apt-get install -y --no-install-recommends ffmpeg curl && rm -rf /var/lib/apt/lists/*
RUN pip install --no-cache-dir fastapi "uvicorn[standard]" yt-dlp requests numpy openai-whisper torch --extra-index-url https://download.pytorch.org/whl/cpu
WORKDIR /app
COPY worker/worker.py .
COPY python_shared /app/python_shared
ENV PYTHONPATH="/app/python_shared"
EXPOSE 8000
CMD ["python", "worker.py"]
