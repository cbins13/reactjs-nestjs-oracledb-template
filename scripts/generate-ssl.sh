#!/usr/bin/env bash
# ============================================================
# scripts/generate-ssl.sh
# Generate a self-signed TLS certificate for development
#
# Output:
#   nginx/ssl/cert.pem  — self-signed certificate (4096-bit RSA)
#   nginx/ssl/key.pem   — private key
#
# Usage:
#   bash scripts/generate-ssl.sh
#   bash scripts/generate-ssl.sh yourdomain.local
#
# For production:
#   Use Let's Encrypt (certbot) and place the output files at:
#     nginx/ssl/cert.pem   ← fullchain.pem
#     nginx/ssl/key.pem    ← privkey.pem
#
# NOTE: Self-signed certs trigger browser security warnings.
#   To suppress in Chrome: chrome://flags/#allow-insecure-localhost
# ============================================================

set -euo pipefail

DOMAIN="${1:-localhost}"
SSL_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)/nginx/ssl"
CERT_FILE="${SSL_DIR}/cert.pem"
KEY_FILE="${SSL_DIR}/key.pem"
DAYS=825   # Max allowed by major browsers

echo ""
echo "============================================================"
echo " Generating self-signed TLS certificate"
echo " Domain:   ${DOMAIN}"
echo " Output:   nginx/ssl/"
echo " Valid for: ${DAYS} days"
echo "============================================================"
echo ""

# Ensure openssl is available
if ! command -v openssl &>/dev/null; then
    echo "[ERROR] openssl not found. Install it and retry."
    echo "        Ubuntu/Debian: sudo apt-get install -y openssl"
    echo "        Windows WSL2:  sudo apt-get install -y openssl"
    exit 1
fi

mkdir -p "${SSL_DIR}"

# Generate private key and self-signed certificate
openssl req -x509 \
    -newkey rsa:4096 \
    -keyout "${KEY_FILE}" \
    -out "${CERT_FILE}" \
    -sha256 \
    -days "${DAYS}" \
    -nodes \
    -subj "/C=US/ST=Development/L=Local/O=AppDev/CN=${DOMAIN}" \
    -addext "subjectAltName=DNS:${DOMAIN},DNS:localhost,IP:127.0.0.1"

echo ""
echo "[OK] Certificate generated:"
echo "     Cert:    ${CERT_FILE}"
echo "     Key:     ${KEY_FILE}"
echo ""
echo "[INFO] The certificate is valid for ${DAYS} days."
echo "[INFO] Certificate fingerprint:"
openssl x509 -in "${CERT_FILE}" -fingerprint -sha256 -noout
echo ""
echo "[NEXT] Start the production stack:"
echo "       scripts/start-prod.bat"
echo ""
