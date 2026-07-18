# Dockerfile for Central License Server
FROM python:3.10-slim

WORKDIR /app

# Install requirements
RUN pip install --no-cache-dir fastapi uvicorn pydantic python-dotenv

# Copy the server script and the license database
COPY central_license_server.py .
COPY server_licenses.json .
COPY static/ static/

# Expose the port
EXPOSE 8002

# Run the server
CMD ["python", "central_license_server.py"]
