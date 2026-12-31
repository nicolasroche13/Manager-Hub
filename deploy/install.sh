#!/usr/bin/env bash
# Première installation sur le VPS (Ubuntu). À lancer une fois, avec sudo.
# Si un Caddy est déjà présent, il est utilisé. Sa configuration n'est jamais modifiée :
# le script affiche seulement le bloc à y ajouter.
set -euo pipefail

DOMAINE="${1:-}"
DEPOT="nicolasroche13/Manager-Hub"
BASE="${HUB_BASE:-/opt/manager-hub}"
export HUB_DATA="${HUB_DATA:-/srv/manager-hub/data}"
PORT="${HUB_PORT:-8765}"

etape() { printf '\n\033[1;34m== %s\033[0m\n' "$*"; }
stop() { printf '\n\033[1;31mArrêt : %s\033[0m\n' "$*" >&2; exit 1; }
[ "$(id -u)" -eq 0 ] || stop "relance avec sudo."
[ ! -f "$BASE/compose.yaml" ] || stop "ce serveur a sa propre configuration ($BASE/compose.yaml). N'utilise pas cet installateur, mais « manager-hub update »."
[ -n "$DOMAINE" ] || stop "indique le domaine : sudo bash install.sh hub.exemple.fr"

etape "1/5 Vérifications"
adresses="$(getent ahosts "$DOMAINE" | awk '{print $1}' | sort -u)" || true
[ -n "$adresses" ] || stop "$DOMAINE ne pointe nulle part. Crée l'enregistrement DNS de type A vers ce VPS, attends quelques minutes, puis relance."
locales="$(ip -o addr show scope global | awk '{sub("/.*","",$4); print $4}')"
for adresse in $adresses; do
  grep -qxF "$adresse" <<<"$locales" || stop "$DOMAINE pointe vers $adresse, qui n'est pas ce VPS. Corrige ou supprime cet enregistrement DNS (A ou AAAA)."
done

# Comment relier l'appli au web ? Le choix de la première installation est conservé.
mode="$(sed -n 's/^HUB_MODE=//p' "$BASE/config.env" 2>/dev/null || true)"
reseau="$(sed -n 's/^HUB_NETWORK=//p' "$BASE/config.env" 2>/dev/null || true)"
if [ -z "$mode" ]; then
  ecoute="$(ss -Hltnp 'sport = :80 or sport = :443')"
  conteneur="$(docker ps --filter publish=443 --format '{{.Names}} {{.Image}}' 2>/dev/null | head -1 || true)"
  if [ -z "$ecoute" ]; then
    mode=caddy
  elif [[ "$conteneur" == *caddy* ]]; then
    mode=reseau
    reseau="$(docker inspect -f '{{range $nom, $_ := .NetworkSettings.Networks}}{{println $nom}}{{end}}' "${conteneur%% *}" |
      grep -vxE 'bridge|host|none|' | head -1)" || true
    [ -n "$reseau" ] || stop "Caddy tourne dans Docker sans réseau dédié (${conteneur%% *}). Montre-moi : docker inspect ${conteneur%% *}"
  elif grep -q '"caddy"' <<<"$ecoute"; then
    mode=local
  else
    printf '%s\n' "$ecoute"
    stop "les ports 80 ou 443 sont occupés par un autre serveur que Caddy. Montre-moi les lignes ci-dessus."
  fi
fi
if [ "$mode" = local ] && [ ! -f "$BASE/version" ] && ss -Hltn "sport = :$PORT" | grep -q .; then
  stop "le port $PORT est déjà pris. Relance avec un autre port : sudo HUB_PORT=8770 bash install.sh $DOMAINE"
fi
case "$mode" in
  caddy) echo "Aucun serveur web : Caddy sera installé avec l'appli." ;;
  local) echo "Caddy trouvé sur le VPS : l'appli écoutera sur 127.0.0.1:$PORT." ;;
  reseau) echo "Caddy trouvé dans Docker : l'appli rejoindra le réseau « $reseau »." ;;
esac

etape "2/5 Outils"
apt-get update -qq
apt-get install -y -qq git curl jq python3 ca-certificates
if ! docker compose version >/dev/null 2>&1; then
  apt-get install -y -qq docker.io docker-compose-v2 docker-buildx
fi
systemctl enable --now docker >/dev/null

etape "3/5 Dossiers"
mkdir -p "$BASE/releases" "$HUB_DATA/backups"
chown -R 10001:10001 "$HUB_DATA"
chmod 700 "$HUB_DATA"
[ -d "$BASE/depot.git" ] || git clone -q --bare "https://github.com/$DEPOT.git" "$BASE/depot.git"
cat >"$BASE/config.env" <<U
HUB_DOMAIN=$DOMAINE
HUB_MODE=$mode
HUB_NETWORK=$reseau
HUB_PORT=$PORT
U

etape "4/5 Mise en service"
version="$(curl -fsS "https://api.github.com/repos/$DEPOT/releases/latest" | jq -r .tag_name)" ||
  stop "aucune version publiée sur GitHub. Lance d'abord « make release » sur ton PC."
git -C "$BASE/depot.git" fetch -q origin '+refs/heads/*:refs/heads/*' '+refs/tags/*:refs/tags/*'
outil="$(mktemp -d)"
git -C "$BASE/depot.git" archive "$version" deploy | tar -x -C "$outil"
bash "$outil/deploy/manager-hub" update
rm -rf "$outil"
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
if { : </dev/tty; } 2>/dev/null; then
  until manager-hub password </dev/tty; do echo "On recommence."; done
else
  echo "Pas de terminal : la personne qui utilise l'appli doit lancer elle-même « sudo manager-hub password »."
fi

if [ "$mode" != caddy ]; then
  amont="127.0.0.1:$PORT"
  [ "$mode" = local ] || amont="manager-hub:8765"
  cat <<U

Manager Hub tourne, mais n'est pas encore relié au web. Aucun site existant n'a été touché.
Bloc à ajouter au Caddyfile, à valider avant de recharger Caddy :

$DOMAINE {
	encode zstd gzip
	header {
		Strict-Transport-Security "max-age=31536000"
		X-Robots-Tag "noindex, nofollow"
	}
	reverse_proxy $amont
}
U
  exit 0
fi

for _ in $(seq 20); do
  if curl -fsS --max-time 5 "https://$DOMAINE/api/health" >/dev/null 2>&1; then
    printf '\nEn ligne : https://%s\n' "$DOMAINE"
    exit 0
  fi
  sleep 3
done
stop "l'application tourne, mais https://$DOMAINE ne répond pas encore. Vérifie que les ports 80 et 443 sont ouverts, puis : sudo manager-hub logs web"
