# Build từ thư mục web: docker build web
# Giai đoạn 1: Node build Vite ra tệp tĩnh (file 04 mục 8)
FROM node:24-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
# Rỗng: web gọi /api cùng origin, nginx chuyển tiếp sang api (cookie refresh token đi kèm)
ARG VITE_API_BASE_URL=
ENV VITE_API_BASE_URL=$VITE_API_BASE_URL
RUN npm run build

# Giai đoạn 2: nginx phục vụ tệp tĩnh
FROM nginx:1.29-alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 80
