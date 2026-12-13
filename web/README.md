# code-rewind on the web

[Open the site](https://code-rewind.xmwhy66.workers.dev/)

Edit the browser UI in `web/public/`. The build pulls statistics, languages, personas and demo data from `src/`. Browser GitHub and AI adapters use public commit metadata only. The CLI retains its own offline report and file-level statistics.

From the repository root, run `node web/build.mjs`, then `python3 -m http.server 8080 --directory web/dist`. Open http://localhost:8080. Only edit source files. The build directory is generated.

## Deployment

Every push to main runs the Website workflow. It checks the project tests and browser build before publishing the current main revision to the code-rewind Worker. Pull requests run checks only. Production verification checks the revision meta tag on the live homepage.

The publish step reads CLOUDFLARE_ACCOUNT_ID and CLOUDFLARE_API_TOKEN from GitHub Actions secrets. Keep both out of source control. Review changes to workflows and deployment dependencies before merging. To roll back, revert the change on main. To retry the current revision, run Website manually on main.
