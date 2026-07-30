FROM python:3.11-slim
RUN pip install --no-cache-dir fastapi "uvicorn[standard]"
WORKDIR /app
COPY brain.py .
EXPOSE 8002
CMD ["python", "brain.py"]
