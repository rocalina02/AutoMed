#!/usr/bin/env bash

set -e

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

echo "🚀 Initializing AutoMed..."

echo ""
echo "📦 Setting up the backend..."
cd "$ROOT_DIR/backend"
if [ -f .env ]; then
  echo "ℹ️  backend/.env already exists; leaving it unchanged"
elif [ -f .env.example ]; then
  cp .env.example .env
  echo "✅ backend/.env created from .env.example"
fi

if npm install; then
  echo "✅ Backend setup complete"
else
  echo "❌ Backend setup failed"
  exit 1
fi

echo ""
echo "📦 Setting up the frontend..."
cd "$ROOT_DIR/frontend"
if [ -f .env ]; then
  echo "ℹ️  frontend/.env already exists; leaving it unchanged"
elif [ -f .env.example ]; then
  cp .env.example .env
  echo "✅ frontend/.env created from .env.example"
fi

if npm install; then
  echo "✅ Frontend setup complete"
else
  echo "❌ Frontend setup failed"
  exit 1
fi

echo ""
echo "🎉 Project initialized successfully!"
echo ""
echo "Next steps:"
echo "1. Update environment variables in backend/.env"
echo "2. Create the base database:"
echo "   mysql -u root -p < bd/structure/db_script.sql"
echo "3. Apply migrations from bd/data in order, for example:"
echo "   mysql -u root -p telemedicina_tfg < bd/data/202605221545_add_medication_alarm_end_date.sql"
echo "4. Start the backend: cd backend && npm run dev"
echo "5. Start the frontend: cd frontend && npm start"
echo ""
echo "Documentation: README.md"
