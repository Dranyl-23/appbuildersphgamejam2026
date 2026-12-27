# Live Operations and Content Management (Laravel PHP)

## Purpose
Keep the game evolving post-jam with regular challenges, seasonal events, and leaderboard seasons — completely free, without monetization or manipulative timers.

## Jam MVP vs. Post-Jam Live-Ops
- **Jam MVP (Dec 28–30):** Static versioned TypeScript content definitions (`src/data/`) + live Laravel Endless Leaderboard API + fast hotfix deploys via Vercel.
- **Post-Jam Live-Ops:** Move rotating challenges, event schedules, and balance manifests into Laravel-managed `content_manifests` and `seasonal_events` tables, refreshed automatically via **Laravel Scheduler** (`routes/console.php`).

## Content manifest format
Every published manifest contains:
- `content_version` (semver/date string)
- `published_at`, optional `starts_at` / `ends_at` (stored in UTC, rendered in player local time)
- `status`: `draft | scheduled | active | archived | rolled_back`
- `min_client_version`
- `daily_seed` and `active_event` payload
- `changelog`

## Laravel Scheduler & Queues (Post-Jam)
- `0 0 * * *` (UTC): Generate deterministic Daily Challenge seed & archive previous day's leaderboard snapshot.
- Weekly Monday `00:00` UTC: Rotate weekly quest pool.
- Queue workers process non-blocking leaderboard aggregation and audit logs.

## Filament Admin Dashboard (Post-Jam)
Role-restricted admin panel for:
- Scheduling seasonal events and toggling rollback flags.
- Moderating suspicious Endless Nightmare leaderboard entries.
- Publishing news / patch notes shown in the Main Menu.
- Adjusting coin/XP reward curves without redeploying frontend assets.

## Live-ops safety rules
- Core campaign always remains accessible offline and after events end.
- Earned cosmetics, skills, and sleighs are never removed when an event expires.
- Admin routes are strictly role-gated, audited, and never exposed to standard Sanctum players.
