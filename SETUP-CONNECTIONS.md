# Auto Post Draft Manager — External Service Setup

The app always keeps publishing disabled. The Blogger integration creates **unpublished drafts only**.

## 0. Automatic Worker deployment from GitHub

A GitHub Actions workflow now deploys the Worker when `src/`, `wrangler.toml`, or the Worker package configuration changes.

In GitHub, open this repository → Settings → Secrets and variables → Actions → New repository secret. Add:

- `CLOUDFLARE_API_TOKEN` — a Cloudflare API token with permission to deploy Workers.
- `CLOUDFLARE_ACCOUNT_ID` — your Cloudflare account ID.

After both secrets are added, open Actions and check the **Deploy Auto Post Draft Manager Worker** workflow. A successful run means the latest Worker code is deployed. The GitHub Pages dashboard is served separately from the repository's Pages settings.

## 1. Google Blogger OAuth

1. Open Google Cloud Console and select or create a project.
2. Enable **Blogger API v3**.
3. Configure the OAuth consent screen. Add your own Google account as a test user while the app is in testing mode.
4. Create an OAuth 2.0 Client ID with application type **Web application**.
5. Add this exact Authorized redirect URI:

   `https://auto-post-draft-manager.solangikhalil92.workers.dev/oauth/google/callback`

6. In Cloudflare Dashboard, open Workers & Pages → auto-post-draft-manager → Settings → Variables and Secrets.
7. Add these as encrypted secrets:
   - `GOOGLE_CLIENT_ID` — OAuth client ID from Google Cloud.
   - `GOOGLE_CLIENT_SECRET` — OAuth client secret.
   - `TOKEN_ENCRYPTION_KEY` — a new, private random string of at least 32 characters. Do not reuse your ADMIN_TOKEN.
8. Add `DASHBOARD_URL` as a variable if your GitHub Pages address differs from the default:
   `https://solangikhalil92-star.github.io/Auto-Post-Draft-Manager/`
9. Deploy the Worker again.
10. In the dashboard, open Connected Blogs → Connect Google Blogger → approve access → Sync Blogger Blogs.

The Worker stores the Google refresh token encrypted in D1. The encryption key must remain available and unchanged; changing it makes the stored token unreadable and requires reconnecting Google.

## 2. Automatic image generation and hosting

The article generator always creates 3–4 section-specific image prompts and SEO alt text. To also generate actual image files and insert them into the HTML:

1. Confirm Workers AI is enabled and the existing `AI` binding is active.
2. Enable Cloudflare Images for the account.
3. Create a Cloudflare API token with permission to upload/manage Images.
4. Add these Worker values:
   - `CF_ACCOUNT_ID` — Cloudflare account ID.
   - `CF_IMAGES_TOKEN` — encrypted secret with Images write permission.
5. Deploy the Worker again.

The Worker uses Cloudflare Workers AI FLUX.1 schnell to generate still images, uploads them to Cloudflare Images, then inserts the hosted image URLs and alt text into the article. If the image credentials are absent, generation still returns the prompts and alt text.

**Animated GIF motion posters:** after at least two generated images are available, the dashboard can assemble a short animated GIF from those visuals using a subtle zoom/sequence effect, then upload it to Cloudflare Images and insert it into the article. This is a slideshow-style motion poster, not a newly generated video scene. The GIF encoder is loaded from cdnjs, so the dashboard browser must be able to access that CDN. Cloudflare Images supports animated GIF uploads and preserves animation by default.

## 3. Existing data and safety

- No D1 columns need to be added for Blogger OAuth. The Worker creates its three OAuth/mapping tables automatically.
- Keep the existing D1 binding named `DB` and Workers AI binding named `AI`.
- Keep `ADMIN_TOKEN` configured as a secret.
- `AUTO_PUBLISH` must remain `false`.
- The Blogger API call uses `isDraft=true`; there is no publish action in this workflow.
- The dashboard first saves a local D1 copy, then attempts to save the same reviewed content to Blogger when Google is connected.
- Topic-overlap checking compares the new topic/title with titles in the blog RSS feed. It is not a full plagiarism detector.
- AI-generated facts, news, quotations, poet attributions and sources still require human verification before publishing.

## 4. First test

1. Add your Blogger site in Connected Blogs using its public URL.
2. Connect the Google account that owns that site.
3. Click Sync Blogger Blogs and confirm the site is mapped.
4. Generate a short test article.
5. Review the SEO brief, article HTML, image prompts and any generated images.
6. Click Save Draft. Confirm the post appears in Blogger's Drafts list and is not published.
