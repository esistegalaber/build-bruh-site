#!/usr/bin/env bash
# Builds the site and syncs it into its bucket(s): ./deploy.sh <landing|docs|all>.
# Runs under your own gcloud sign-in. The bucket names are shared with build-bruh-infra (modules/site).
set -euo pipefail

readonly LANDING_BUCKET=gs://build-bruh-site-landing
readonly DOCS_BUCKET=gs://build-bruh-site-docs

# HTML is cached for 5 minutes, the content-hashed files in _astro for a year.
readonly HTML_CACHE_CONTROL='public, max-age=300'
readonly ASSET_CACHE_CONTROL='public, max-age=31536000, immutable'

usage() {
  echo "usage: $0 <landing|docs|all>" >&2
  exit 2
}

# deploy PROJECT BUCKET: builds the workspace, syncs its dist, then sets the headers.
deploy() {
  local project=$1 bucket=$2
  npm run build --workspace="$project"
  [ -d "$project/dist" ] || { echo "$project/dist is missing after the build" >&2; exit 1; }
  gcloud storage rsync "$project/dist" "$bucket" --recursive --delete-unmatched-destination-objects
  gcloud storage objects update "$bucket/**.html" --cache-control="$HTML_CACHE_CONTROL"
  gcloud storage objects update "$bucket/_astro/**" --cache-control="$ASSET_CACHE_CONTROL"
}

[ "$#" -eq 1 ] || usage

# Always from the repository root, wherever it is called from.
cd "$(dirname "$0")"

case "$1" in
  landing) deploy landing "$LANDING_BUCKET" ;;
  docs) deploy docs "$DOCS_BUCKET" ;;
  all)
    deploy landing "$LANDING_BUCKET"
    deploy docs "$DOCS_BUCKET"
    ;;
  *) usage ;;
esac
