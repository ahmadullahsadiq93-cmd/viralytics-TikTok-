# TikTok Viral Analyzer — delivery outcomes

## Creator dashboard and navigation

- [x] Provide a responsive creator analytics website with clear navigation for Overview, Videos, Insights, Creator profile, Settings, and Admin.
- [x] Identify preview/demo sample data as illustrative and never imply it came from a live account; the UI shows the available-data requirement for TikTok profile and recent-video metrics.
- [x] Display a clear setup/availability state when TikTok approval, OAuth credentials, or HTTPS configuration are missing.

## Secure account connection and authorized data

- [ ] Allow the user to connect TikTok only through official OAuth; never request or store a TikTok password. OAuth credentials and callback are not configured in this preview.
- [ ] Present the connected profile and recent videos/metrics available through approved scopes, with official TikTok links where available; current profile and video records are illustrative preview content.
- [x] Ground insights in authorized data and avoid claiming exact best posting hours or other unsupported analytics; the page flags sample data and disclaims unsupported best-time analytics.

## Creator discovery and admin

- [x] Let a user open the configured creator's TikTok profile; the user chooses whether to follow in TikTok.
- [x] Provide an admin setup surface for future protected user management and aggregate statistics; do not represent unavailable demo data as live, and clearly surface when server-side admin integration is not configured.

## Account and setup experience

- [x] Provide an app-account sign-in entry point using the project's configured sign-in flow; the standalone email/password and password-reset endpoints from the supplied Android backend are not yet migrated.
- [x] Explain that live TikTok access depends on developer approval, credentials, and HTTPS configuration.
