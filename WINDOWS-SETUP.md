# Auto Post Draft Manager — Windows Setup

This repository already contains wrangler.toml, src/index.js, and the migrations/ folder. Do not create a second Wrangler configuration in Cloudflare.

## 1. Download the project
1. Open https://github.com/solangikhalil92-star/Auto-Post-Draft-Manager
2. Select Code → Download ZIP.
3. Extract the ZIP. The extracted folder should be named similar to Auto-Post-Draft-Manager-main.
4. Open that extracted folder in File Explorer.

## 2. Open PowerShell in the project folder
In File Explorer, open the extracted project folder, click the address bar, type powershell, and press Enter.

Check these paths:

    Test-Path .\wrangler.toml
    Test-Path .\src\index.js
    Test-Path .\migrations\0002_saas_auth.sql
    Test-Path .\migrations\0003_auth_rate_limits.sql

All four commands should return True.

## 3. Confirm Wrangler login

    npx.cmd wrangler whoami

If not logged in, run:

    npx.cmd wrangler login

Complete the browser authorization and return to PowerShell.

## 4. Apply D1 migrations
Run this from the project root (the folder containing wrangler.toml):

    npx.cmd wrangler d1 migrations apply auto-post-draft-manager-db --remote

Review the output. If Wrangler reports a SQL error, stop and share the complete output; do not paste migration SQL into the D1 Console.

## 5. Deploy the Worker
Only after migrations complete successfully:

    npx.cmd wrangler deploy

## Important
- The D1 database is remote. Do not delete or recreate it.
- Do not paste npx commands into the Cloudflare D1 SQL Console.
- Do not run ALTER TABLE statements manually if Wrangler reports a migration problem.
- This setup does not configure Google OAuth, Cloudflare Images secrets, email verification, or per-user Blogger OAuth. Those are separate tasks.