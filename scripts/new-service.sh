#!/bin/sh
# Usage: sh scripts/new-service.sh project   -> creates services/project-service from _template
set -e
name="$1"; [ -n "$name" ] || { echo "usage: new-service.sh <name>"; exit 1; }
dest="services/$name-service"
[ -e "$dest" ] && { echo "$dest exists"; exit 1; }
cp -r services/_template "$dest"
rm -rf "$dest/node_modules" "$dest/dist" "$dest/src/generated"
title="$(echo "$name" | sed 's/./\U&/') Service"
sed -i "s/template-service/$name-service/g" "$dest/package.json" "$dest/src/health/health.controller.ts"
sed -i "s/Template Service/$title/" "$dest/src/main.ts"
echo "Created $dest. Next: add it to SERVICES in scripts/dev.js, the database to infra/postgres/init.sql, and the route to services/api-gateway/src/routes.ts."
