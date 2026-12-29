# Build stage
FROM node:20-alpine AS build
WORKDIR /app

# Copy dependency definition files to cache installations
COPY package*.json ./
RUN npm ci

# Copy the rest of the application code
COPY . .

# Set Vite environment variable using build arguments
ARG VITE_API_BASE_URL=/api
ENV VITE_API_BASE_URL=$VITE_API_BASE_URL

ARG VITE_AZURE_TENANT_ID=14cd626f-3b98-4985-b48f-f1c584fe76a3
ARG VITE_AZURE_CLIENT_ID=b99cea36-d590-419f-a2c0-47044357a4f0
ENV VITE_AZURE_TENANT_ID=$VITE_AZURE_TENANT_ID
ENV VITE_AZURE_CLIENT_ID=$VITE_AZURE_CLIENT_ID

ARG VITE_PROCTORING_API_URL=https://oryskillset.oryfolks.com
ARG VITE_PROCTORING_URL=https://oryskillset.oryfolks.com
ENV VITE_PROCTORING_API_URL=$VITE_PROCTORING_API_URL
ENV VITE_PROCTORING_URL=$VITE_PROCTORING_URL

# Build the frontend assets
RUN npm run build

# Production stage
FROM nginx:alpine
COPY --from=build /app/dist /usr/share/nginx/html
COPY nginx.conf /etc/nginx/conf.d/default.conf
EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
