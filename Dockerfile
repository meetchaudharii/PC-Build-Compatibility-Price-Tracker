# Builds the website + backend into one container.
FROM node:22-alpine

WORKDIR /app

# Install the backend's packages first (this layer is cached between builds).
COPY backend/package.json backend/
RUN cd backend && npm install --omit=dev

# Copy the backend code and the frontend page.
COPY backend/ backend/
COPY frontend/ frontend/

EXPOSE 3000
CMD ["node", "backend/server.js"]
