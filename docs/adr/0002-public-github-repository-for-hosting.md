# Host the page and the hourly job from a public GitHub repository

The page must open on a phone with no signal and show the last Snapshot it loaded. A page hosted on GitHub can do that; a Google Apps Script page cannot, because it must reach Google every time it opens. We therefore made the repository public and host both the page and the hourly job on GitHub, at no cost.

## Considered Options

- **Google Apps Script**: private code and easy Google Sheet logging, but no opening without signal, a Google banner, a long address and slower loading.
- **Cloudflare free tier**: would also work, but needs a new account for no gain over GitHub.

## Consequences

- The code is readable by anyone. This is acceptable because every source is public and the project holds no passwords or keys. Nothing secret may ever be committed.
- GitHub's timed jobs can start several minutes late, and GitHub switches them off after 60 days without repository activity. The job needs a guard against the second.
- To open without signal, a service worker (`site/sw.js`) keeps the page's files and the page keeps the last Snapshot (`site/lib/load.js`). The network always goes first, so nobody is left on an old version. It works from the second visit on, or once the first has finished loading. A new file of the page must be added to the list in `sw.js`; a test checks it.
