#!/usr/bin/env bash
set -euo pipefail

REPO="velunahq/veluna"
API_URL="https://api.github.com/repos/${REPO}/releases/latest"
RELEASES_URL="https://github.com/${REPO}/releases/latest"

TEMP_DIR=$(mktemp -d)
trap 'rm -rf "$TEMP_DIR"' EXIT

info() {
  echo -e "\033[1;37m==>\033[0m $1"
}

error() {
  echo -e "\033[1;31mError:\033[0m $1" >&2
  exit 1
}

extract_tag() {
  printf '%s\n' "$1" | sed -nE 's/.*"tag_name"[[:space:]]*:[[:space:]]*"([^"]+)".*/\1/p' | head -n 1
}

extract_asset_url() {
  local json="$1"
  local ext="$2"
  local escaped_ext="${ext//./\\.}"
  printf '%s\n' "$json" \
    | grep -Eo "\"browser_download_url\"[[:space:]]*:[[:space:]]*\"[^\"]*${escaped_ext}\"" \
    | head -n 1 \
    | sed -E 's/.*"browser_download_url"[[:space:]]*:[[:space:]]*"([^"]+)".*/\1/'
}

main() {
  command -v curl >/dev/null 2>&1 || error "curl is required to install Veluna."

  local arch
  arch=$(uname -m)
  case "$arch" in
    x86_64|amd64) ;;
    *) error "Unsupported architecture: ${arch}. Download a build from ${RELEASES_URL}." ;;
  esac

  local sudo_cmd=""
  if [[ "$EUID" -ne 0 ]]; then
    command -v sudo >/dev/null 2>&1 || error "sudo is required to install packages. Re-run as root or install sudo."
    sudo_cmd="sudo"
  fi

  local pm=""
  local ext=""
  if command -v pacman >/dev/null 2>&1; then
    pm="pacman"
    ext=".pkg.tar.zst"
  elif command -v apt >/dev/null 2>&1; then
    pm="apt"
    ext=".deb"
  elif command -v dnf >/dev/null 2>&1; then
    pm="dnf"
    ext=".rpm"
  else
    error "Unsupported package manager. Supported: pacman, apt, dnf. Download the AppImage from ${RELEASES_URL}."
  fi

  local tag=""
  local download_url=""
  local release_json=""

  if release_json=$(curl -fsSL -H "Accept: application/vnd.github+json" "$API_URL" 2>/dev/null); then
    tag=$(extract_tag "$release_json" || true)
    download_url=$(extract_asset_url "$release_json" "$ext" || true)
  fi

  if [[ -z "$download_url" ]]; then
    local effective_url=""
    effective_url=$(curl -fsSLI -o /dev/null -w '%{url_effective}' "$RELEASES_URL" 2>/dev/null || true)
    if [[ "$effective_url" == */releases/tag/* ]]; then
      tag="${effective_url##*/}"
      local ver="${tag#v}"
      local base="https://github.com/${REPO}/releases/download/${tag}"
      case "$pm" in
        pacman) download_url="${base}/veluna-${ver}-1-x86_64.pkg.tar.zst" ;;
        apt) download_url="${base}/veluna_${ver}_amd64.deb" ;;
        dnf) download_url="${base}/veluna-${ver}-1.x86_64.rpm" ;;
      esac
    fi
  fi

  [[ -n "$download_url" ]] || error "Could not determine the latest ${pm} package URL. Download manually from ${RELEASES_URL}."
  [[ -n "$tag" ]] || tag="latest"

  local filename="${download_url##*/}"
  local package_path="${TEMP_DIR}/${filename}"

  info "Installing Veluna ${tag} (${pm})..."
  curl -fsSL# "$download_url" -o "$package_path" || error "Download failed: ${download_url}"

  case "$pm" in
    pacman) ${sudo_cmd:+$sudo_cmd} pacman -U --noconfirm "$package_path" ;;
    apt) ${sudo_cmd:+$sudo_cmd} apt install -y "$package_path" ;;
    dnf) ${sudo_cmd:+$sudo_cmd} dnf install -y "$package_path" ;;
  esac

  info "Veluna ${tag} installed successfully."
}

main "$@"
