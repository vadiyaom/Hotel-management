#!/usr/bin/env bash
set -euo pipefail

mkdir -p uploads/rooms

python -c "
import app.models
from app.core.database import Base, SessionLocal, engine
from app.models.user import User
from seed import run_seed

Base.metadata.create_all(bind=engine)
db = SessionLocal()
try:
    has_users = db.query(User.id).first() is not None
finally:
    db.close()

if not has_users:
    print('Database is empty — running idempotent seed...')
    print('Seeded:', run_seed())
else:
    print('Database already contains data — skipping seed.')
"

exec uvicorn app.main:app --host 0.0.0.0 --port "${PORT:-8000}"
