#!/usr/bin/env bash
# Première installation sur le VPS (Ubuntu). À lancer une fois, avec sudo.
set -euo pipefail

DOMAINE="${1:-todo.nicolas-roche.fr}"
DEPOT="nicolasroche13/Manager-Hub"
BASE=/opt/manager-hub
DONNEES=/srv/manager-hub/data

etape() { printf '\n\033[1;34m== %s\033[0m\n' "$*"; }
stop() { printf '\n\033[1;31mArrêt : %s\033[0m\n' "$*" >&2; exit 1; }
[ "$(id -u)" -eq 0 ] || stop "relance avec sudo."

etape "1/5 Vérifications"
adresses="$(getent ahosts "$DOMAINE" | awk '{print $1}' | sort -u)" || true
[ -n "$adresses" ] || stop "$DOMAINE ne pointe nulle part. Crée l'enregistrement DNS de type A vers ce VPS, attends quelques minutes, puis relance."
locales="$(ip -o addr show scope global | awk '{sub("/.*","",$4); print $4}')"
for adresse in $adresses; do
  grep -qxF "$adresse" <<<"$locales" || stop "$DOMAINE pointe vers $adresse, qui n'est pas ce VPS. Corrige ou supprime cet enregistrement DNS (A ou AAAA)."
done
if [ ! -f "$BASE/version" ] && ss -Hltn 'sport = :80 or sport = :443' | grep -q .; then
  ss -Hltnp 'sport = :80 or sport = :443'
  stop "un autre serveur web occupe déjà les ports 80 ou 443. Montre-moi les lignes ci-dessus."
fi

etape "2/5 Outils"
apt-get update -qq
apt-get install -y -qq git curl jq ca-certificates
if ! docker compose version >/dev/null 2>&1; then
  apt-get install -y -qq docker.io docker-compose-v2 docker-buildx
fi
systemctl enable --now docker >/dev/null

etape "3/5 Dossiers"
mkdir -p "$BASE/releases" "$DONNEES/backups"
chown -R 10001:10001 "$DONNEES"
chmod 700 "$DONNEES"
[ -d "$BASE/depot.git" ] || git clone -q --bare "https://github.com/$DEPOT.git" "$BASE/depot.git"
echo "HUB_DOMAIN=$DOMAINE" >"$BASE/config.env"

etape "4/5 Mise en service"
version="$(curl -fsS "https://api.github.com/repos/$DEPOT/releases/latest" | jq -r .tag_name)" ||
  stop "aucune version publiée sur GitHub. Lance d'abord « make release » sur ton PC."
git -C "$BASE/depot.git" fetch -q origin '+refs/heads/*:refs/heads/*' '+refs/tags/*:refs/tags/*'
outil="$(mktemp)"
git -C "$BASE/depot.git" show "$version:deploy/manager-hub" >"$outil"
bash "$outil" update
rm -f "$outil"
ln -sfn "$BASE/current/deploy/manager-hub" /usr/local/bin/manager-hub

minuterie() { # nom, description, fréquence
  cat >"/etc/systemd/system/manager-hub-$1.service" <<U
[Unit]
Description=$2
After=network-online.target docker.service
[Service]
Type=oneshot
ExecStart=/usr/local/bin/manager-hub $1
U
  cat >"/etc/systemd/system/manager-hub-$1.timer" <<U
[Unit]
Description=$2
[Timer]
OnCalendar=$3
RandomizedDelaySec=60
Persistent=true
[Install]
WantedBy=timers.target
U
}
minuterie update "Mise à jour de Manager Hub" "*:0/10"
minuterie backup "Sauvegarde de Manager Hub" "*-*-* 03:30:00"
systemctl daemon-reload
systemctl enable -q --now manager-hub-update.timer manager-hub-backup.timer

etape "5/5 Mot de passe"
until manager-hub password </dev/tty; do echo "On recommence."; done

for _ in $(seq 20); do
  if curl -fsS --max-time 5 "https://$DOMAINE/api/health" >/dev/null 2>&1; then
    printf '\nEn ligne : https://%s\n' "$DOMAINE"
    exit 0
  fi
  sleep 3
done
stop "l'application tourne, mais https://$DOMAINE ne répond pas encore. Vérifie que les ports 80 et 443 sont ouverts, puis : sudo manager-hub logs web"
