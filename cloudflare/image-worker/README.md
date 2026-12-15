# Ulaa image service (Cloudflare Worker + R2)

All site images now live in a Cloudflare **R2** bucket and are served by this Worker.

- Reads are public and cached (`https://ulaa-images.ulaatrips-img.workers.dev/<path>`).
- Uploads / deletes / renames are accepted only from a signed-in **admin**. The Worker
  asks the database (`public.is_admin()`), so your admin allowlist and MFA rules still apply.
- The database only stores the URLs. Postgres, Auth and the edge functions stay on Supabase.

## 1. One-time Cloudflare setup (PowerShell, from this folder)

```powershell
cd Y:\Websites\Ulaa\cloudflare\image-worker
npx wrangler login
npx wrangler r2 bucket create ulaa-images
npx wrangler deploy
```

`wrangler.toml` maps the Worker to `images.ulaatrips.com`. That needs the **ulaatrips.com**
domain to use Cloudflare DNS (free plan is fine). If it does not:

1. Delete the `routes = [...]` block in `wrangler.toml` and run `npx wrangler deploy`.
2. Wrangler prints a `https://ulaa-images.<your-subdomain>.workers.dev` URL. Use that as the base URL.
3. Put it in `VITE_IMAGE_CDN_URL` (step 4), in the SQL script's `new_base`, and in the
   `connect-src` list in `vercel.json` (replace `https://ulaa-images.ulaatrips-img.workers.dev`).

Pick the final domain now: the URL is stored in the database, so changing it later means
running the SQL script again.

Check it is alive: open `https://ulaa-images.ulaatrips-img.workers.dev/` and you should see `Ulaa images`.

## 2. Copy the existing files into R2

Use **rclone** (https://rclone.org/downloads/). Supabase Storage speaks the S3 protocol, and so does R2.

- Supabase keys: Dashboard > Storage > S3 Connection > create an access key.
- R2 keys: Cloudflare > R2 > Manage API tokens > create a token with *Object Read & Write*.

`rclone config` (or paste this into `%APPDATA%\rclone\rclone.conf`):

```ini
[supa]
type = s3
provider = Other
access_key_id = <supabase s3 access key id>
secret_access_key = <supabase s3 secret>
endpoint = https://<project-ref>.supabase.co/storage/v1/s3
region = <region shown in the S3 Connection panel>
force_path_style = true

[r2]
type = s3
provider = Cloudflare
access_key_id = <r2 access key id>
secret_access_key = <r2 secret>
endpoint = https://<cloudflare-account-id>.r2.cloudflarestorage.com
no_check_bucket = true
```

Use the project that actually still holds the files as `<project-ref>`: the old one
(`wephglgonrmtcmhfbjqe`) unless you already copied the bucket to the new one.

```powershell
rclone copy supa:ulaa r2:ulaa-images --exclude ".emptyFolderPlaceholder" --transfers 8 --progress
rclone check supa:ulaa r2:ulaa-images --size-only --exclude ".emptyFolderPlaceholder"
```

The second command must finish with `0 differences found`. The bucket includes the
`thumbs/` folder, so thumbnails come across too.

## 3. Switch the site over

1. In **Vercel > Settings > Environment Variables** add
   `VITE_IMAGE_CDN_URL = https://ulaa-images.ulaatrips-img.workers.dev` (the same base URL as above), then redeploy.
2. After the new build is live, run `supabase/migration/migrate_image_urls_to_r2.sql` in the
   Supabase SQL Editor: dry run first, then `dry_run := false`, then a dry run again to see `0`.
3. Run the `rclone copy` command once more to pick up anything uploaded in the meantime.

Until step 2 runs, old Supabase URLs still work (the app understands both), so the order
above is safe.

## 4. Test

- Admin > edit a trip > upload a photo: it should show a `https://ulaa-images.ulaatrips-img.workers.dev/...` URL.
- Replace the photo: the old file should disappear from the R2 bucket.
- Open the public site: trip cards, albums and the About page should show their photos.

## Changing the Supabase project later

Edit `SUPABASE_URL` and `SUPABASE_ANON_KEY` in `wrangler.toml` and run `npx wrangler deploy`.
The images and their URLs do not change.

## Notes

- Everything is served with a 1-year immutable cache. That is safe because the app gives every
  upload a new timestamped path; it never overwrites an existing URL.
- Uploads are limited to JPEG, PNG, WebP, GIF, AVIF and SVG, up to 25 MB.
- R2's free tier (10 GB, 1M writes and 10M reads a month, no egress fees) covers a site this size.
- `scripts/refresh-storage-cache-control.mjs` is no longer needed. `scripts/mirror-site-images.mjs`
  and `scripts/make-thumbs.mjs` still read the old Supabase bucket, so leave them alone for now.
