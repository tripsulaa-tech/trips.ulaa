# Ulaa: Database and Image Storage Migration

Date: 15 Dec 2026
Repo: `tripsulaa-tech/trips.ulaa` (local: `Y:\Websites\Ulaa`)
Commit: `85ef09e` "Switch to new Supabase project and Cloudflare R2 images"

> This file holds no passwords or keys. Never add them here.

---

## 1. Why

The Supabase project the site used had its quota exhausted (the org showed "Grace period is over"). Two changes were made:

1. **Database, Auth and edge functions** moved to a brand new Supabase project.
2. **All images** moved off Supabase Storage to **Cloudflare R2**, served through a Cloudflare Worker. R2 has no egress fees, and egress was what ran out the quota.

## 2. Final architecture

| Part | Where it lives now |
|---|---|
| Website | Vercel project `trips-ulaa` (builds from GitHub `main`) |
| Database, Auth, edge functions | Supabase project `wyxijpnrrozidcpwefdd` (Singapore, "Ulaa") |
| Images (files) | Cloudflare R2 bucket `ulaa-images` |
| Image URL / uploads | Cloudflare Worker `ulaa-images`, at `https://ulaa-images.ulaatrips-img.workers.dev` |
| Email | Resend, domain `ulaatrips.com` (verified), sender `bookings@ulaatrips.com` |
| DNS for `ulaatrips.com` | Vercel (not Cloudflare), so no custom domain for images |

Previous Supabase projects (no longer used by the app):

- `wephglgonrmtcmhfbjqe` (Seoul): the project the repo pointed to before this migration.
- `xoeqzwpcpnzghdmafoyt` (Mumbai): the source the data was copied from.

### How images work

- **Reads:** public. The browser loads `https://ulaa-images.ulaatrips-img.workers.dev/<path>` and the Worker serves the file from R2 (cached at the edge).
- **Writes (upload, delete, rename):** only from a signed-in admin. The Worker checks the user against the Supabase database, so the admin allowlist and MFA rules still apply.
- **Old links:** the app understands both old Supabase storage URLs and new Worker URLs.

## 3. Code changes (commit `85ef09e`, 25 files)

New files:

- `cloudflare/image-worker/` (`src/index.js`, `wrangler.toml`, `README.md`)
- `src/services/imageStorage.ts`
- `src/utils/storageUrls.ts`
- `supabase/migration/migrate_image_urls_to_r2.sql`

Edited files:

- `middleware.ts`, `vercel.json`, `.env.example`, `.gitignore`
- `supabase/schema.sql` and `supabase/migration/add_follow_up_due_notifications.sql` (push trigger URLs now point to the new project)
- `scripts/refresh-storage-cache-control.mjs` (comment only)
- Image handling: `src/utils/imageUrls.ts`, `src/utils/utils-index.ts`, `src/services/api/shared.ts`, `src/services/api/trips.ts`, `src/admin/AdminAlbums.tsx`, `src/admin/LogoStudioMailEditor.tsx`, `src/admin/LogoStudioSiteLogos.tsx`, `src/admin/home-sections/InstagramMomentsSection.tsx`, `src/admin/trips/useTripFormModal.ts`, `src/admin/usePhotoDiscardOnClose.ts`, `src/components/ui/ImageUploadField.tsx`, `src/components/ui/MultiImageUploadField.tsx`

Not committed on purpose: `compare.sql`, `wephgl_result.txt`, `xoeqzw_result.txt`, `.env`, `.env.local`, `.vercel`.

## 4. What was done, in order

### 4.1 Cloudflare R2 and the Worker

1. Created a Cloudflare account and enabled R2 (needs a payment method even on the free tier; free allowance 10 GB storage, 1M writes, 10M reads per month, zero egress fees).
2. Created the bucket `ulaa-images`.
3. Deployed the Worker from `cloudflare/image-worker`:

   ```powershell
   cd Y:\Websites\Ulaa\cloudflare\image-worker
   npx wrangler login
   npx wrangler deploy
   ```

4. The custom route `images.ulaatrips.com` failed (the domain is not on Cloudflare DNS). Fixed by removing the `routes` block from `wrangler.toml`, setting `workers_dev = true`, registering the workers.dev subdomain `ulaatrips-img`, and redeploying.

### 4.2 Getting the images into R2

- The images had been downloaded from Supabase as one zip per folder: `about`, `album-covers`, `albums`, `founder`, `gallery`, `testimonial-photos`, `thumbs`, `trip-covers`, `trip-end-banners`, `trips`, `why-ulaa`.
- PowerShell `Expand-Archive` failed on some files because of the 260-character Windows path limit (one gallery file has a very long name). Fix: extract with 7-Zip (or `tar`) into a short folder such as `C:\u`.
- The folders were then uploaded to the R2 bucket from the Cloudflare dashboard. The folder layout must match Supabase exactly, because the database stores these paths.

### 4.3 New Supabase project: database

Enabled `pg_net` and `pg_cron` on the new project, then copied the data from the `xoeq` project:

```powershell
$a="$env:TEMP\auth.sql"; $f="$env:TEMP\public.sql"
pg_dump $old --data-only -t auth.users -t auth.identities -t auth.mfa_factors -f $a
pg_dump $old --schema=public --no-owner -f $f
# replace old project refs with the new one inside public.sql
[IO.File]::WriteAllText($f, ([IO.File]::ReadAllText($f) -replace 'wephglgonrmtcmhfbjqe|xoeqzwpcpnzghdmafoyt','wyxijpnrrozidcpwefdd'))
psql $new -f $a
psql $new -f $f
```

Notes:

- Errors `schema "public" already exists` and `permission denied to change default privileges` are harmless.
- Connection strings use the Session pooler. In a connection URL, `@` in a password must be written `%40`.

Things the dump does not carry, recreated by hand:

- **Vault secret** `edge_function_secret` (read from the old project, created on the new one).
- **2 cron jobs** (read from `cron.job`, project refs replaced, re-scheduled).
- **6 Realtime tables** (added to the `supabase_realtime` publication).

### 4.4 Edge functions and secrets

```powershell
npx supabase login
npx supabase link --project-ref wyxijpnrrozidcpwefdd
npx supabase functions deploy send-push --no-verify-jwt
npx supabase functions deploy send-booking-email
```

Secrets set on the new project (names only):

`VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` (must start with `mailto:`), `RESEND_API_KEY`, `RESEND_FROM_EMAIL`, `EDGE_FUNCTION_SECRET` (same value as the Vault `edge_function_secret`).

`SUPABASE_URL`, `SUPABASE_ANON_KEY` and `SUPABASE_SERVICE_ROLE_KEY` are provided automatically.

The old VAPID private key could not be recovered (Supabase never shows secret values again), so a **new VAPID pair** was generated. Everyone who had enabled push notifications must enable them again.

### 4.5 Pointing the code at the new project

- Replaced the old project refs with `wyxijpnrrozidcpwefdd` in `middleware.ts`, `.env`, `cloudflare/image-worker/wrangler.toml`, `supabase/schema.sql`, `supabase/migration/add_follow_up_due_notifications.sql` and the script comment. `git grep` for the old refs now returns nothing.
- Put the new project's legacy `anon` key into `.env`, `middleware.ts` and `wrangler.toml`, then redeployed the Worker. (Its payload was checked: `ref` = `wyxijpnrrozidcpwefdd`, `role` = `anon`.)
- Replaced `https://images.ulaatrips.com` with the workers.dev URL in the code and set `VITE_IMAGE_CDN_URL` in `.env`.
- Put the new public VAPID key in `.env` (`VITE_VAPID_PUBLIC_KEY`).

### 4.6 Image links in the database

`supabase/migration/migrate_image_urls_to_r2.sql` rewrites Supabase storage URLs to Worker URLs. Run as a dry run, applied with `dry_run := false`, then a dry run again:

- First dry run: 45 rows would be rewritten.
- Applied: 45 rows rewritten (tables: `completed_trips`, `gallery`, `site_content`, `testimonials`, `trip_leaders`, `upcoming_trips`).
- Final dry run: 0 rows.

### 4.7 Vercel (via CLI)

```powershell
npx vercel login
npx vercel link          # project: trips-ulaa
```

Production variables now set:

| Variable | Value | Type |
|---|---|---|
| `VITE_SUPABASE_URL` | `https://wyxijpnrrozidcpwefdd.supabase.co` | config |
| `VITE_SUPABASE_ANON_KEY` | new legacy anon key | config (public by design) |
| `VITE_VAPID_PUBLIC_KEY` | new public key | config |
| `VITE_IMAGE_CDN_URL` | `https://ulaa-images.ulaatrips-img.workers.dev` | config |
| `SUPABASE_URL` | new project URL | secret (cannot be pulled back) |
| `SUPABASE_ANON_KEY` | new legacy anon key | secret (cannot be pulled back) |

Why two needed extra steps:

- `SUPABASE_URL` and `SUPABASE_ANON_KEY` were created by an old integration, so `--force` could not overwrite them. They had to be removed and added again.
- `.env` held a `sb_publishable_...` key, which is not the key the app and middleware use. It was replaced with the verified `eyJ...` anon key.

Then committed and pushed to `main`, which starts a Vercel deployment.

## 5. Open items (do these)

1. **Missing images.** On the live trip page some image requests failed (for example `IMG_7950.webp`, `IMG_7951.webp`, `IMG_7953` to `IMG_7956`, and two `chapter-2026-...` files). Check one failing URL:

   ```powershell
   curl.exe -I "<failing image URL>"
   ```

   - `404`: the file is not in R2. Dashboard drag and drop can drop files. Upload only the missing ones with `rclone copy C:\u r2:ulaa-images --ignore-existing --exclude ".emptyFolderPlaceholder"`, then `rclone check C:\u r2:ulaa-images --size-only` should report 0 differences.
   - Other errors or a missing CORS header: a Worker change is needed.
2. **Auth URLs.** In the new Supabase project, set Authentication, URL Configuration: Site URL and redirect URLs to the production domain.
3. **Check for newer data.** The repo previously pointed to `wephg`, but the data was copied from `xoeq`. Compare the newest enquiries and bookings in both. Anything entered on `wephg` after the earlier move is missing.
4. **Test on the live site:** admin login (and MFA), upload then delete one image, submit a test enquiry, confirm the push notification and the booking email arrive.
5. **Rotate secrets exposed during setup:**
   - Both Supabase database passwords (same password was used on both projects).
   - The VAPID key pair (then re-set `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, and update `VITE_VAPID_PUBLIC_KEY` in `.env` and Vercel).
   - The Resend API key (delete the old one, create a new one, set `RESEND_API_KEY`).
6. **Cleanup:**
   - Disconnect any old Supabase integration in Vercel (Integrations) so it cannot overwrite the new values.
   - Delete the temporary S3 access key created in the old Supabase project.
   - Delete temporary files in `%TEMP%` (`auth.sql`, `public.sql`, `cron.sql`, `realtime.sql`, `apply.sql`, `v.env`); they contain real data.
7. **Free-plan limits to know:** Cloudflare free Workers allow 100,000 requests per day (every image view goes through the Worker). If images fail late on a very busy day, serve images straight from R2 and keep the Worker for uploads only.

## 6. Scripts not changed

`mirror-site-images.mjs` and `make-thumbs.mjs` still read the old Supabase bucket. `refresh-storage-cache-control.mjs` is no longer needed. They do not affect the live site.

## 7. Lessons and gotchas

- Typing `powershell` inside PowerShell does not reload the PATH. Close the window and open a new one after installing `rclone`.
- `Expand-Archive` in Windows PowerShell 5.1 fails on paths over 260 characters, and it deletes the files it already extracted when it fails. Use 7-Zip or `tar` into a short folder.
- A password in a connection URL must be URL-encoded once (`@` becomes `%40`). Encoding it twice gives "password authentication failed".
- `<password>` and `REAL_PASSWORD` in a command are placeholders. They must be replaced before running.
- The VAPID private key is the short one (about 43 characters); the public key is the long one (about 87). `VAPID_SUBJECT` must start with `mailto:`.
- `git grep` only searches tracked files. Use `git grep --untracked` to include new files.
- Supabase secrets cannot be read back after saving. Keep a copy of the VAPID private key and the Resend key somewhere safe (a password manager).

## 8. Quick rollback

The old Supabase projects were not modified (only read from). To roll back, restore the previous commit (`cbafedc`) and the previous Vercel values, then redeploy. This only works while the old project has quota.
