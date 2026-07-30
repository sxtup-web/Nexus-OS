FROM python:3.11-slim
RUN pip install --no-cache-dir fastapi "uvicorn[standard]"
WORKDIR /app
COPY brain/brain.py .
COPY python_shared /app/python_shared
ENV PYTHONPATH="/app/python_shared"
EXPOSE 8002
CMD ["python", "brain.py"]
