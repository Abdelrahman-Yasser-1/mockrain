# Release checklist

What the owner does by hand to release Mockrain, in order. The commands are for version `1.0.0`. For another version,
change the number in each one. Run them from the folder of the repository, on a Mac or Linux, with Node 26.

A beta, such as `1.0.0-beta.1`, goes the same way with four differences: What's new keeps no date, `npm publish` gets
`--tag beta`, the release on GitHub gets `--prerelease` and not `--latest`, and the checks "Before the day" can wait.
npm gives its first version the tag `latest` too, so `npx mockrain` works from the first beta. A later beta moves it only
with `npm dist-tag add mockrain@1.0.0-beta.2 latest`.

Nothing here runs by itself, except that a version tag builds the installers and makes a draft release.

## Before the day

- [ ] Do the usability check with five people (T17.J9 in the [spec](specs/backend-app-v2/spec.md)), and fix what stops them.
- [ ] Decide about updates (T17.K1). The app cannot update itself, and the notes say so. If 1.0 must do it, K1 comes first.
- [ ] Decide if the active response of a route should stay after a restart. Today it goes back to Normal, and the notes say
      so.
- [ ] Use a screen reader for the five tasks of the usability check. The
      [audit](specs/backend-app-v2/reviews/2026-12-28-accessibility-audit.md) could not do that.

### The name

The name is in the package, the bundle id, the data folder and the headers. After the release it is hard to change.

- [ ] See if the name is free on npm. `E404` means that it is free:

  ```sh
  npm view mockrain
  ```

- [ ] See if the domain is free, and buy it if you want one. Do the same for each ending that matters to you:

  ```sh
  whois mockrain.dev
  whois mockrain.com
  ```

- [ ] Search the trademark registers for the name and for names that sound like it, in the classes for software (9 and 42):
      [WIPO](https://branddb.wipo.int), [EUIPO](https://euipo.europa.eu/eSearch/) and
      [USPTO](https://tmsearch.uspto.gov). This is a first look and no legal advice.

If the name must change, stop here. Change `brand.json` and run `yarn brand:apply` in a pull request of its own.

### A rehearsal

- [ ] Build every installer without a tag. This makes no release. It takes up to an hour:

  ```sh
  gh workflow run release-builds.yml --ref main
  gh run list --workflow release-builds.yml --limit 1
  gh run watch RUN_ID --exit-status
  gh run download RUN_ID --dir ../mockrain-installers
  ```

- [ ] Install the app on a Mac, on Windows and on Linux with the guide page [Install the app](../guide/install.md).
      Nobody has seen the warnings of these systems with this app yet. If the page is wrong, correct it.

## The day

### 1. Set the version

- [ ] Start from a `main` where every check is green:

  ```sh
  git switch main && git pull --ff-only
  gh run list --branch main --limit 10
  git switch -c release/1.0.0
  ```

- [ ] Put the number in the packages, the app and its lock file:

  ```sh
  perl -pi -e 's/"version": "0\.0\.0"/"version": "1.0.0"/' engine/package.json app/package.json docs-site/package.json app/src-tauri/tauri.conf.json
  perl -pi -e 's/^version = "0\.0\.0"/version = "1.0.0"/' app/src-tauri/Cargo.toml
  cargo update --workspace --offline --manifest-path app/src-tauri/Cargo.toml
  node app/scripts/check-installer.mjs --versions --tag v1.0.0
  ```

- [ ] In `CHANGELOG.md`, change the heading `## Unreleased` to `## 1.0.0`, with the date after it. Put a new, empty
      `## Unreleased` above it.
- [ ] In `app/src/guide/discovery.ts`, add the date to the release `1.0`, such as `date: '2027-01-15'`. The test
      `K4-AC-1` says that there is no date before the release. Take out that line of the test.
- [ ] Check, commit and open the pull request:

  ```sh
  git diff
  yarn check && yarn lint && yarn typecheck && yarn test
  git commit -am "chore(release): set version 1.0.0"
  git push -u origin release/1.0.0
  gh pr create --fill
  ```

- [ ] "About" and "What's new" look different now, so the design check asks for new pictures. Take them from CI, as
      [Design baselines](../app/design-baseline/README.md) says, and look at them.
- [ ] Merge when every check is green.

### 2. Make the npm file

- [ ] On the merged commit, make the file and check it. This does not publish:

  ```sh
  git switch main && git pull --ff-only
  yarn install --immutable
  yarn workspace mockrain check:package --out ../mockrain.tgz
  npm publish ../mockrain.tgz --dry-run
  ```

  The last command must say `mockrain@1.0.0`, and list `dist`, `dashboard`, `assets` and `schemas`.

### 3. Tag, and test the draft

- [ ] Tag the same commit. The tag starts the builds:

  ```sh
  git tag -a v1.0.0 -m "Mockrain 1.0.0"
  git push origin v1.0.0
  gh run list --workflow release-builds.yml --limit 1
  gh run watch RUN_ID --exit-status
  ```

- [ ] Download the draft and check the sums. Nobody else can see it yet:

  ```sh
  gh release download v1.0.0 --dir ../mockrain-1.0.0
  (cd ../mockrain-1.0.0 && shasum -a 256 --check SHA256SUMS.txt)
  ```

- [ ] Open one of these installers. "About" must say "Version 1.0.0". Make a backend, start it, send a call and quit.
- [ ] Put the notes on the draft. The first command takes them from the changelog and makes the links work on that page:

  ```sh
  awk '/^## /{on=($2=="1.0.0"); next} on' CHANGELOG.md | sed 's#](guide/#](https://github.com/Abdelrahman-Yasser-1/mockrain/blob/v1.0.0/guide/#g' > ../notes.md
  gh release edit v1.0.0 --title "Mockrain 1.0.0" --notes-file ../notes.md
  gh release view v1.0.0 --web
  ```

### 4. Publish

From here you cannot go back: npm never lets anybody use a number twice.

- [ ] Publish the npm package. npm asks for your second factor:

  ```sh
  npm login
  npm whoami
  npm publish ../mockrain.tgz
  ```

  npm wants a passkey or a security key on the account (Account, Two-Factor Authentication) and shows a link to confirm.
  It can take a few minutes until the version is there.

- [ ] Use it as a new person would, in an empty folder:

  ```sh
  cd "$(mktemp -d)" && npx mockrain@1.0.0 --help
  ```

- [ ] Go back to the folder of the repository, and publish the release on GitHub:

  ```sh
  gh release edit v1.0.0 --draft=false --latest
  ```

- [ ] Open the page of the release without signing in. Download one file and compare its sum.
- [ ] Offer the new files on the docs site: change `version` in `docs-site/src/lib/release.ts` and `VERSION` in
      `docs-site/public/install.sh`, not before the release is public. Then press each download on the first page, and run the command for the Mac.
- [ ] Take new pictures for the first page when the app looks different: in `app/`, run
      `yarn screenshots --home ../docs-site/src/assets/home` after `yarn workspace mockrain build:dashboard`.

## If something is wrong

- **Before step 4:** delete the draft and the tag, correct the fault in a pull request, and start again at step 2:

  ```sh
  gh release delete v1.0.0 --cleanup-tag --yes
  git tag -d v1.0.0
  ```

- **After npm has it:** correct the fault and release `1.0.1`. Warn the people who have the old one:

  ```sh
  npm deprecate mockrain@1.0.0 "Please use 1.0.1."
  ```

## Once: sign the Mac app

This is optional: the install command already works without a warning, for free. After this, macOS opens a download from a
browser without one too ([ADR-026](adr/026-signed-mac-app.md)). Use your own account, not the one
of an employer: macOS shows its name.

- [ ] Join the [Apple Developer Program](https://developer.apple.com/programs/enroll/) as a person. It costs money every year.
- [ ] In Xcode, open Settings, Accounts, your team, "Manage Certificates", and add a "Developer ID Application" certificate.
- [ ] In Keychain Access, export that certificate as `mockrain.p12` with a password.
- [ ] On [App Store Connect](https://appstoreconnect.apple.com/access/integrations/api), make a team key with the access
      "Developer". Download the `.p8` file: that works only once. Note the key ID and the issuer ID.
- [ ] Put the five secrets in the environment `release` of the repository. GitHub gives them to `main` and to a tag `v*` only.
      Each command asks for the value or reads the file, so nothing stays in the history of the terminal:

  ```sh
  openssl base64 -A -in mockrain.p12 | gh secret set APPLE_CERTIFICATE --env release
  gh secret set APPLE_CERTIFICATE_PASSWORD --env release
  gh secret set APPLE_API_KEY --env release
  gh secret set APPLE_API_ISSUER --env release
  gh secret set APPLE_API_KEY_FILE --env release < AuthKey_KEYID.p8
  ```

- [ ] Keep both files in a password manager, and delete them from the disk.
- [ ] Try it without a release: `gh workflow run release-builds.yml`. Both Mac builds must say "Apple has checked".
- [ ] With the first signed release, correct the guide page "Install the app", the first page of the docs site, and the
      caveats in the Homebrew cask.

## Later

These are not part of 1.0. Each one needs a decision, and some cost money every year.

- **Signing on Windows.** It needs a certificate from a paid service. See [ADR-025](adr/025-unsigned-releases.md).
- **Updates in the app** (T17.K1).
- **The address of the docs site.** It is online at <https://mockrain-docs.vercel.app> and follows `main`. For a domain of its
  own, see [its README](../docs-site/README.md).
- **The image of the team server.** CI builds and tests it, and does not publish it.
