FROM python:3.11-slim
RUN apt-get update && apt-get install -y --no-install-recommends ffmpeg && rm -rf /var/lib/apt/lists/*
RUN pip install --no-cache-dir fastapi "uvicorn[standard]"
WORKDIR /app
COPY prep/prep.py .
COPY python_shared /app/python_shared
ENV PYTHONPATH="/app/python_shared"
EXPOSE 8001
CMD ["python", "prep.py"]
