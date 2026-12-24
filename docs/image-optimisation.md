# Images and thumbnails

All images are stored in Cloudflare R2 and served by the Worker in `cloudflare/image-worker/`.

- Uploading through admin compresses the photo and creates a 720px thumbnail under `thumbs/`.
- Grids and cards load the thumbnail. If it is missing, the original loads instead.
- Pexels and Unsplash links are requested at 720px, but uploading your own copy is better.
- Banners and enlarged views load the full image.

To fix a photo with no thumbnail, upload it again in admin.
