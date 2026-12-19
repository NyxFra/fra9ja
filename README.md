# Fra9ja — free-first social community starter

This is a deployable starter for a small community app. It includes:
- Public account registration (anyone with the site link can sign up)
- Email/password sign-in
- Member profiles
- Text posts and comments
- Post reporting
- Members can delete their own posts
- Row Level Security (RLS) policies in the database

## Important limits

This is an MVP, not a finished large-scale social network. It does not yet include direct messages, image uploads, friend requests, automated moderation, or a polished moderator dashboard. Reports need to be reviewed in the Supabase dashboard. Do not advertise it as fully moderated or completely private.

A free plan is not a permanent guarantee. Free hosting/database providers can impose limits, pause inactive projects, change terms, or introduce charges for optional usage. Keep usage within the free tier and do not enable paid add-ons. Never enter payment details if you want to avoid charges.

## 1. Create the database

1. Create a Supabase account and a new project. Choose the free plan. Do not add a paid add-on.
2. In the project dashboard, open **SQL Editor**.
3. Open `supabase/schema.sql` from this project, copy all its contents, paste into SQL Editor, and run it.
4. Open **Project Settings → API** (or the API keys page). Copy the Project URL and the `anon` / publishable public key. Never copy the `service_role` key.

## 2. Configure Fra9ja

Edit `src/config.js`:
- Replace `PASTE_YOUR_SUPABASE_PROJECT_URL_HERE` with your Project URL.
- Replace `PASTE_YOUR_SUPABASE_ANON_PUBLIC_KEY_HERE` with your public anon/publishable key.

The public anon key is designed to be used in a browser. Database security comes from the RLS policies. Never put a service-role key or database password in browser code or GitHub.

## 3. Test locally

You need Node.js installed:
```bash
npm install
npm run dev
```
Open the local URL Vite prints. Test account signup, email confirmation, sign-in, posting, commenting, reporting, and deleting your own post.

If email confirmation is enabled, new members must click the confirmation email before signing in. Configure the Supabase Auth URL settings with your local development URL while testing.

## 4. Publish free using Cloudflare Pages

1. Create a GitHub repository and upload the project files. Do not commit secrets such as database passwords or service-role keys.
2. In Cloudflare, open **Workers & Pages → Create → Pages → Connect to Git**.
3. Select the repository. Framework preset: **Vite**. Build command: `npm run build`. Build output directory: `dist`.
4. Deploy. Cloudflare will give you a `*.pages.dev` address.
5. In Supabase **Authentication → URL Configuration**, set the Site URL to your Cloudflare Pages address and add that address to the Redirect URLs allowlist.
6. Test signup and email confirmation from the public address.

This starter's config.js contains only the browser-safe anon key. For a more mature project, move configuration to build-time environment variables.

## 5. Moderation and safety before sharing the link

- Keep the Supabase project owner account secure with a unique password and two-factor authentication.
- Review reports regularly in the Supabase dashboard.
- To hide a reported post, use the dashboard/table editor to set `posts.is_hidden = true`.
- Remove spam accounts through Supabase Auth when necessary.
- Publish community rules and a contact method for moderation before sharing widely.
- Do not collect unnecessary personal information. Do not ask members to post phone numbers, addresses, school names, passwords, or live locations.
- A public link means the link can be forwarded. It is not access control.

## 6. Useful next improvements

Add moderator-only database roles and a protected moderation panel, rate limits/anti-spam, account deletion, privacy policy, terms, and image upload with strict storage policies before expanding the community.

## Project files

- `index.html` — app interface
- `src/main.js` — authentication, feed, posts, comments and reporting
- `src/config.js` — Supabase browser config
- `src/style.css` — responsive styling
- `supabase/schema.sql` — database tables and security policies
