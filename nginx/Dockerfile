# ============================================================
# nginx/Dockerfile
# NGINX reverse proxy image
#
# This Dockerfile bakes in the production config.
# In development, docker-compose.dev.yml bind-mounts
# nginx.dev.conf over /etc/nginx/conf.d/default.conf.
# ============================================================
FROM nginx:alpine

# Remove default server config
RUN rm /etc/nginx/conf.d/default.conf

# Copy the production config into the image
# In development, docker-compose.dev.yml bind-mounts nginx.dev.conf
# over /etc/nginx/conf.d/default.conf, so the dev file does not need
# to be baked into the image.
COPY nginx.prod.conf /etc/nginx/conf.d/default.conf

EXPOSE 80 443

CMD ["nginx", "-g", "daemon off;"]
