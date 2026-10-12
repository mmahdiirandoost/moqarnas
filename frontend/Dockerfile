FROM node:20-alpine
WORKDIR /app
COPY package*.json ./
RUN npm install --legacy-peer-deps
COPY public/ ./public/
COPY src/ ./src/
ENV REACT_APP_API_URL=http://localhost:8000/api \
    GENERATE_SOURCEMAP=false
RUN npm run build
RUN npm install -g serve
EXPOSE 3000
CMD ["serve","-s","build","-l","3000","--single"]
