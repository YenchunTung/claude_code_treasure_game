---
description: Build the frontend and deploy it to Vercel, then report the live URL
allowed-tools: Bash, PowerShell, Read, Write, Edit, Glob
---

Deploy this project's frontend to Vercel and give the user the public URL at the end.

Follow these steps:

1. **Check the Vercel CLI is available**: run `vercel --version`. If it's not installed, install it with `npm install -g vercel` and verify again.

2. **Check authentication**: run `vercel whoami`. If not logged in, do NOT run `vercel login` yourself (it's interactive) — ask the user to run `! vercel login` in the prompt, then continue after they've done it.

3. **Ensure `vercel.json` exists** in the project root. This project builds with Vite into `./build` (not the default `dist`), so create it if missing:

   ```json
   {
     "buildCommand": "npm run build",
     "outputDirectory": "build",
     "framework": "vite"
   }
   ```

4. **Verify the production build works locally** before deploying: run `npm run build`. If it fails, fix the build errors first and re-run until it succeeds.

5. **Deploy**: run `vercel --prod --yes`. If the project isn't linked yet, the `--yes` flag accepts the defaults for project setup. Capture the production URL from the command output.

6. **Report the result**: give the user the production URL (e.g. `https://<project>.vercel.app`) as a clickable link, and remind them:
   - The Express/SQLite API server (`server/`) is NOT deployed — Vercel only hosts the static frontend, so sign-in and score persistence won't work on the live site; "Play as Guest" works fully.
   - If any step failed, report exactly what failed and what the user needs to do.
