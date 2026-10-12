FROM nginx:1.27

# Remove default config
RUN rm /etc/nginx/conf.d/default.conf

# Copy our reverse proxy config
COPY nginx.conf /etc/nginx/conf.d/default.conf

# Health check
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
    CMD wget -qO- http://localhost/api/auth/login/ || exit 1

EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]
