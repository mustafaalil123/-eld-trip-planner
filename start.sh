#!/bin/bash
# Start both backend and frontend dev servers

echo "Starting ELD Trip Planner..."

# Backend
cd backend
if [ ! -d venv ]; then
  python3 -m venv venv
  source venv/bin/activate
  pip install -r requirements.txt -q
fi
source venv/bin/activate
python manage.py runserver 8000 &
BACKEND_PID=$!
echo "✓ Django backend started (PID $BACKEND_PID) → http://localhost:8000"

# Frontend
cd ../frontend
if [ ! -d node_modules ]; then
  npm install -q
fi
npm run dev &
FRONTEND_PID=$!
echo "✓ Vite frontend started (PID $FRONTEND_PID) → http://localhost:5173"

echo ""
echo "App running at http://localhost:5173"
echo "Press Ctrl+C to stop both servers."

trap "kill $BACKEND_PID $FRONTEND_PID 2>/dev/null; exit" INT TERM
wait
