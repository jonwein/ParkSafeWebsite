#!/bin/bash
set -euo pipefail

# Uploads the built site (dist/) to S3 and clears CloudFront's cache.
#
#   npm run build && infra/publish.sh
#
# Takes the bucket and distribution from SITE_BUCKET and DISTRIBUTION_ID (as GitHub Actions
# sets them), or else from the parksafe-web stack's outputs.

STACK_NAME="${STACK_NAME:-parksafe-web}"
REGION=us-east-1
DIST_DIR="$(cd "$(dirname "$0")/.." && pwd)/dist"

output() {
    aws --region "$REGION" cloudformation describe-stacks --stack-name "$STACK_NAME" \
        --query "Stacks[0].Outputs[?OutputKey=='$1'].OutputValue | [0]" --output text
}

SITE_BUCKET="${SITE_BUCKET:-$(output BucketName)}"
DISTRIBUTION_ID="${DISTRIBUTION_ID:-$(output DistributionId)}"

if [ ! -f "$DIST_DIR/index.html" ]; then
    echo "No build found in $DIST_DIR; run npm run build first." >&2
    exit 1
fi

# The app's invite links need this file, and its shared-car links the share host's copy (the
# viewer-request function serves that one on share.parksafeapp.com). A build that lost them
# (GitHub's artifact upload drops hidden folders unless told not to) would publish without them
# and quietly break the links.
AASA=".well-known/apple-app-site-association"
AASA_SHARE=".well-known/apple-app-site-association-share"
for file in "$AASA" "$AASA_SHARE"; do
    if [ ! -f "$DIST_DIR/$file" ]; then
        echo "$DIST_DIR/$file is missing; the app's links would stop opening it." >&2
        exit 1
    fi
done

# Fingerprinted assets never change, so browsers keep them for a year. Old ones are left in
# place for pages still open on the previous build.
if [ -d "$DIST_DIR/_astro" ]; then
    aws s3 sync "$DIST_DIR/_astro" "s3://$SITE_BUCKET/_astro" \
        --cache-control "public,max-age=31536000,immutable"
fi

# Everything else: browsers revalidate on every visit; CloudFront keeps a copy for a day,
# and the invalidation below replaces it on every publish.
aws s3 sync "$DIST_DIR" "s3://$SITE_BUCKET" \
    --delete \
    --exclude "_astro/*" \
    --cache-control "public,max-age=0,s-maxage=86400"

# Apple fetches these to verify the app's links. They have no extension, so name their type.
for file in "$AASA" "$AASA_SHARE"; do
    aws s3 cp "$DIST_DIR/$file" "s3://$SITE_BUCKET/$file" \
        --content-type application/json \
        --cache-control "public,max-age=0,s-maxage=86400"
done

INVALIDATION_ID="$(aws cloudfront create-invalidation \
    --distribution-id "$DISTRIBUTION_ID" \
    --paths "/*" \
    --query Invalidation.Id --output text)"

echo "Published to s3://$SITE_BUCKET; CloudFront invalidation $INVALIDATION_ID is clearing the cache."
