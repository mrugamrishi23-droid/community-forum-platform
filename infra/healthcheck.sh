#!/bin/sh
set -eu
curl -fsS "${API_URL:-http://localhost:3001}/categories" >/dev/null
