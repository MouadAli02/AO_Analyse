FROM python:3.11-slim

WORKDIR /app

# Install system dependencies
RUN apt-get update && apt-get install -y \
    libmagic1 \
    && rm -rf /var/lib/apt/lists/*

# Copy requirements if exists
COPY requirements.txt ./

# Install Python dependencies
RUN if [ -f requirements.txt ]; then pip install --no-cache-dir -r requirements.txt; fi

# Copy application
COPY . .

# Expose port (change if your agent uses another port)
EXPOSE 9000

# Health check (optional, adapt if needed)
HEALTHCHECK --interval=30s --timeout=10s --start-period=5s --retries=3 \
    CMD python -c "print('health ok')"

# Run agent (adapt the command to your entrypoint)
CMD ["python", "orchestrator/ao_agent.py"]
