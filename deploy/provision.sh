#!/usr/bin/env bash
# One-time server setup for the hosted Ajo demo. Run as root on a fresh Ubuntu 24.04 server:
#   ssh root@<ip> 'bash -s' < deploy/provision.sh
# Installs Node 22, Caddy (HTTPS) and a firewall, and creates the "ajo" user that runs the app.
# Only ports 22, 80 and 443 are opened. Fiber RPC ports (8237-8277) stay on 127.0.0.1.
set -euo pipefail
export DEBIAN_FRONTEND=noninteractive

apt-get update -q
apt-get install -yq curl ca-certificates gnupg ufw rsync python3 debian-keyring debian-archive-keyring apt-transport-https

# Node 22
if ! node --version 2>/dev/null | grep -q '^v2[2-9]'; then
  curl -fsSL https://deb.nodesource.com/setup_22.x | bash -
  apt-get install -yq nodejs
fi

# Caddy
if ! command -v caddy >/dev/null; then
  curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/gpg.key' | gpg --dearmor -o /usr/share/keyrings/caddy-stable-archive-keyring.gpg
  curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/debian.deb.txt' > /etc/apt/sources.list.d/caddy-stable.list
  apt-get update -q && apt-get install -yq caddy
fi

# App user, with the same SSH keys as root so deploy/push.sh can log in as it.
id ajo >/dev/null 2>&1 || useradd -m -s /bin/bash ajo
install -d -o ajo -g ajo -m 700 /home/ajo/.ssh
install -o ajo -g ajo -m 600 /root/.ssh/authorized_keys /home/ajo/.ssh/authorized_keys
loginctl enable-linger ajo   # the app's user service runs at boot, without anyone logged in

# Firewall
ufw allow OpenSSH
ufw allow 80/tcp
ufw allow 443/tcp
ufw --force enable

# Swap, so five Fiber nodes fit in 2 GB of RAM
if ! swapon --show | grep -q .; then
  fallocate -l 2G /swapfile && chmod 600 /swapfile && mkswap /swapfile && swapon /swapfile
  echo '/swapfile none swap sw 0 0' >> /etc/fstab
fi

echo "provisioned: node $(node --version), $(caddy version | cut -d' ' -f1)"
