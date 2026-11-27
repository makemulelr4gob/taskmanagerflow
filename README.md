# TaskManagerFlow

A responsive task manager with projects, a board and list view, priorities, due dates, search, and JSON backup export.

Tasks are stored in the current browser's local storage. The app starts with an empty workspace.
It has no backend, accounts, or cross-device sync. Clearing browser data removes the workspace.
Use Export backup to save a JSON copy.

## Hosting

Serve the repository root as a static website. No build step or dependencies are required.
GitHub Pages can publish the main branch root. .nojekyll preserves the .well-known folder.
Vercel can import this repository with the Other preset.

## Domain

The intended domain is taskmanagerflow.com. DNS must be configured after deployment.
The Microsoft identity association file contains the supplied application ID.
Domain association does not establish verified publisher status or integrate Microsoft sign-in.
