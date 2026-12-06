# PakWeb Studio — One-Time Setup Guide (simple English)

After this setup you NEVER upload a ZIP again. You post and edit from your phone at
`https://YOUR-SITE.pages.dev/admin`, and the website updates by itself in 1–2 minutes.

Everything here is **free**: GitHub, Cloudflare Pages, Decap CMS.

---------------------------------------------------------------

## Step 1 — Put the files on GitHub (10 minutes)

1. Make a free account at github.com (use your business email).
2. Tap **New repository**. Name it `pakwebstudio`. Choose **Public** (free and simplest). Create it.
3. Unzip `PakWebStudio-GitHub-repo.zip` on a computer. In your new repository tap
   **Add file → Upload files**, drag ALL the unzipped files and folders in
   (build.js, admin, content, data, functions, static, SETUP-GUIDE.md …) and tap **Commit changes**.

## Step 2 — Connect Cloudflare Pages (5 minutes)

1. Cloudflare dashboard → **Workers & Pages → Create → Pages → Connect to Git**.
2. Choose your `pakwebstudio` repository.
3. Fill in exactly:
   - **Build command:** `node build.js`
   - **Build output directory:** `dist`
4. Tap **Save and Deploy**. After a minute you get your address, like `pakwebstudio.pages.dev`.
   (If the name is different, remember it — it is called YOUR-SITE below.)

## Step 3 — Allow the admin login (10 minutes, one time)

1. On GitHub: your profile picture → **Settings → Developer settings → OAuth Apps → New OAuth App**.
   - Application name: `PakWeb Studio Admin`
   - Homepage URL: `https://YOUR-SITE.pages.dev`
   - Authorization callback URL: `https://YOUR-SITE.pages.dev/api/callback`
   Tap **Register application**, then **Generate a new client secret**. Keep this page open.
2. On Cloudflare: your Pages project → **Settings → Variables and Secrets** → add two values
   (type **Secret**):
   - `GITHUB_CLIENT_ID` = the Client ID from GitHub
   - `GITHUB_CLIENT_SECRET` = the Client secret from GitHub
3. On GitHub, open the file `admin/config.yml` → pencil icon (edit) → change the 3 lines marked `CHANGE`:
   - `repo:` → `your-github-username/pakwebstudio`
   - `base_url:` → `https://YOUR-SITE.pages.dev`
   - `site_url:` and `display_url:` → `https://YOUR-SITE.pages.dev`
   Tap **Commit changes**.
4. Also open `data/settings.json` and change `"site_url"` to `https://YOUR-SITE.pages.dev`
   (or do it later inside the admin panel → Settings).

## Step 4 — Log in and post

1. Open `https://YOUR-SITE.pages.dev/admin` on your phone and tap **Login with GitHub**.
2. You will see five sections:
   - **Blog / Guides / Facts** → tap **New**, write the title, short description, picture (optional) and text,
     then **Publish**. Each post becomes its own page automatically.
   - **Offers** → add title, one short line, start/end date. The **Switch ON** toggle shows it as a banner on
     Home and Pricing. Switch it off (or let the end date pass) and it disappears.
   - **Settings** → change WhatsApp number, WhatsApp Channel link, **support email**, all prices,
     and the main Home texts. One change updates every page.
3. After **Publish**, wait 1–2 minutes and refresh the site. No ZIP, no upload.

## Before you go live — please check

- In **Settings**, set your real **support email** (it shows `support@example.com` until you change it).
- Check the WhatsApp number and Channel link on the Contact page.

## When you buy your own domain

1. Cloudflare Pages → your project → **Custom domains** → add the domain.
2. Admin → Settings → change **Site address** to the new domain.
3. Edit `admin/config.yml` (`base_url`, `site_url`, `display_url`) to the new domain.
4. On GitHub → your OAuth App → change Homepage URL and callback URL to the new domain.
5. Submit `https://YOUR-DOMAIN/sitemap.xml` in Google Search Console.

## Good to know

- Only people with write access to your GitHub repository can use the admin. Never share your GitHub password.
- If login says "GitHub keys are not set", re-check Step 3 point 2, then re-deploy once from Cloudflare.
- Pictures you upload go to `static/uploads` and appear on the site automatically.
