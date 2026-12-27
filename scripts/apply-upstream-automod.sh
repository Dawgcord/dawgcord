#!/usr/bin/env bash
set -euo pipefail

# Apply the pinned upstream AutoMod work to an existing clean Meowcord checkout.
# Does not reset, clean, stash, or overwrite an uncommitted working tree.

if ! git rev-parse --show-toplevel >/dev/null 2>&1; then
  echo "ERROR: run this from an existing Git checkout of meowcorded/meowcord." >&2
  exit 2
fi
root="$(git rev-parse --show-toplevel)"
cd "$root"
remote_url="$(git remote get-url origin 2>/dev/null || true)"
if [[ "$remote_url" != *"meowcorded/meowcord"* ]]; then
  echo "ERROR: origin is not the expected meowcorded/meowcord repository: ${remote_url:-<missing>}" >&2
  exit 2
fi
# Preserve untracked SQL/archive backups in-place; do not demand that the user
# move or delete their data backups just to run this script.
tracked_dirty=0
if ! git diff --quiet || ! git diff --cached --quiet; then
  tracked_dirty=1
fi
unexpected_untracked="$(git ls-files --others --exclude-standard | while IFS= read -r file; do
  case "$file" in
    *.sql|*.sql.gz|*.dump|*.dump.gz|*.tgz|*.tar.gz|*.zip.bak|*.bak|*backup*.sql|*backup*.tgz|*backup*.tar.gz) ;;
    *) printf '%s\n' "$file" ;;
  esac
done)"
if [[ "$tracked_dirty" -ne 0 || -n "$unexpected_untracked" ]]; then
  echo "ERROR: tracked changes or untracked source files are present. Commit/export them before applying upstream patches." >&2
  if [[ "$tracked_dirty" -ne 0 ]]; then git status --short >&2; fi
  if [[ -n "$unexpected_untracked" ]]; then printf 'Untracked non-backup files:\n%s\n' "$unexpected_untracked" >&2; fi
  echo "Untracked SQL/archive backup files are left untouched and may remain in place." >&2
  exit 2
fi

commits=(
  # Foundational instance AutoMod/admin/join-reason stack.
  24b4922b850e8bbb62b8ce97097f4e3cf0b603ac
  47b16ce413593ac9f1bd708803e65fd133d3ed59
  6c2d8a1ca2f4eaf7fac308ed45381804bdb00c68
  # Spam-wave/raid stack, in dependency order.
  295ea5349b24762ec7a810161ea0177abcb8bb75
  395348a91ce57ffd4fa8bd0c6976597588db6e4b
  4dabdce5247525c386fe583702a605688574b348
  39678f960ecbe63bd1902eba68f5391578470c95
  7c7d93e27ece082cba5b2962de144c4dcbe9ec35
  dd512daefc8464ed97836ab21279c8d2696fc5ea
  04686bad9be77aa2e836ef885d27bdb0d01d554b
  # Separate E2EE local-mention fix.
  7242b05f8c2fb64412681fac6bbbd30da4d2a1ab
)

echo "Fetching origin so the pinned commits are available..."
git fetch origin --tags
for commit in "${commits[@]}"; do
  if git merge-base --is-ancestor "$commit" HEAD; then
    echo "Already contained in HEAD: $commit"
    continue
  fi
  if ! git cat-file -e "$commit^{commit}" 2>/dev/null; then
    echo "Trying to fetch pinned commit object: $commit"
    git fetch origin "$commit" || true
  fi
  if ! git cat-file -e "$commit^{commit}" 2>/dev/null; then
    echo "ERROR: commit $commit is not available after fetching origin." >&2
    echo "No more commits were applied after this point." >&2
    exit 3
  fi
  echo "Cherry-picking $commit"
  git cherry-pick "$commit" || {
    echo "Cherry-pick stopped at $commit. Resolve conflicts, then run git cherry-pick --continue or --abort." >&2
    exit 4
  }
done

echo "Pinned AutoMod commits applied. Run the project's build/typecheck/tests before deploying."
