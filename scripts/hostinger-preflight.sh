#!/usr/bin/env bash
# Read-only host inspection. No installation, configuration reads, credentials or service changes.
set -eu
printf 'Contrôle lecture seule — aucune modification\n'
printf '\nSystème : '
uname -srm
printf '\nProcesseurs disponibles : '
getconf _NPROCESSORS_ONLN
printf '\nMémoire (kB) :\n'
if [ -r /proc/meminfo ]; then
  awk '/^(MemTotal|MemAvailable):/ { print }' /proc/meminfo
fi
printf '\nEspace disque racine :\n'
df -Pk / | awk 'NR==1 {print "Total_kB Utilisé_kB Libre_kB Pourcentage"} NR==2 {print $2,$3,$4,$5}'
printf '\nOutils (sans lire les réglages) :\n'
for tool in docker node bun python3; do
  if command -v "$tool" >/dev/null 2>&1; then
    "$tool" --version
  else
    printf '%s : absent\n' "$tool"
  fi
done
printf '\nDocker : accès et service\n'
if command -v docker >/dev/null 2>&1; then
  if docker info --format 'Version={{.ServerVersion}} Conteneurs={{.Containers}}' 2>/dev/null; then
    docker compose version 2>/dev/null || printf 'Compose indisponible\n'
  else
    printf 'Docker inaccessible pour ce compte (aucune permission modifiée)\n'
  fi
fi
printf '\nAucune donnée applicative, adresse réseau ou clé collectée.\n'