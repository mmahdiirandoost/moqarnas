#!/bin/bash
# Run Django makemigrations inside the running backend container
docker compose exec backend python manage.py makemigrations "$@"
