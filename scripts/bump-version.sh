#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")/.."

ROOT="package.json"
FILES=("$ROOT" "apps/landing-page/package.json" "apps/trainee/package.json" "apps/coach/package.json")

current=$(node -p "require('./$ROOT').version")
bump="${1:-patch}"

case "$bump" in
    major | minor | patch)
        IFS=. read -r major minor patch <<<"$current"
        case "$bump" in
            major)
                major=$((major + 1))
                minor=0
                patch=0
                ;;
            minor)
                minor=$((minor + 1))
                patch=0
                ;;
            patch) patch=$((patch + 1)) ;;
        esac
        next="$major.$minor.$patch"
        ;;
    *)
        if [[ ! "$bump" =~ ^[0-9]+\.[0-9]+\.[0-9]+$ ]]; then
            echo "Usage: $0 [patch|minor|major|x.y.z]" >&2
            exit 1
        fi
        next="$bump"
        ;;
esac

for file in "${FILES[@]}"; do
    node -e '
        const fs = require("fs");
        const file = process.argv[1];
        const pkg = JSON.parse(fs.readFileSync(file, "utf8"));
        pkg.version = process.argv[2];
        fs.writeFileSync(file, JSON.stringify(pkg, null, 4) + "\n");
    ' "$file" "$next"
done

echo "Bumped version from $current to $next in ${FILES[*]}"
