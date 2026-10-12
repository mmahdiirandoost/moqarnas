#!/bin/bash
set -e
BOLD="\033[1m" CYAN="\033[0;36m" GREEN="\033[0;32m" YELLOW="\033[0;33m" RESET="\033[0m"

echo -e "${BOLD}${CYAN}"
echo "┌────────────────────────────────────────────────┐"
echo "│  Renovation Platform — Violet / Magenta Theme  │"
echo "│  Interior · Exterior · Floor Plan AI Design    │"
echo "└────────────────────────────────────────────────┘"
echo -e "${RESET}"

[ ! -f .env ] && cp .env.example .env && echo -e "${YELLOW}⚠ .env created — add your ANTHROPIC_API_KEY then re-run.${RESET}" && exit 1

echo -e "\n${BOLD}Building Docker images...${RESET}"
docker compose build --parallel

echo -e "\n${BOLD}Starting services...${RESET}"
docker compose up -d

echo -e "\n${BOLD}Waiting for backend...${RESET}"
for i in $(seq 1 24); do
  docker compose exec -T backend python manage.py check --database default 2>/dev/null && break
  echo -n "." && sleep 5
done && echo ""

echo -e "\n${BOLD}Creating admin user...${RESET}"
docker compose exec -T backend python manage.py shell -c "
from apps.users.models import User
if not User.objects.filter(is_superuser=True).exists():
    User.objects.create_superuser(username='admin',email='admin@renovate.com',
        first_name='Admin',last_name='User',password='admin123',role='admin')
    print('✓ admin@renovate.com / admin123')
else: print('✓ Admin already exists')
" 2>/dev/null || true

echo -e "\n${GREEN}${BOLD}✓ Platform ready!${RESET}"
echo ""
echo "  Frontend:    http://localhost"
echo "  AI Studio:   http://localhost/ai-design"
echo "  3D Designer: http://localhost/room-designer"
echo "  API:         http://localhost/api"
echo "  Admin:       http://localhost/admin"
echo "  DB:          localhost:5432"
echo ""
echo "  Login: admin@renovate.com / admin123"
echo ""
echo "  Logs: docker compose logs -f backend"
echo "        docker compose logs -f front"
