## Hardware

- MacBook Air M4 with 16GB of memory and 512GB of storage, running macOS.

## Editor

- [Zed](https://zed.dev), because it's fast and stays out of my way.

## Terminal

- [Ghostty](https://ghostty.org): native and GPU-accelerated, with no Electron.
- Zsh with the [Starship](https://starship.rs) prompt.

## Everyday apps

- [Claude Duet](https://claude.com/blog/claude-duet) is the assistant I use every day.
- [Things 3](https://culturedcode.com/things/) keeps my to-dos. I [wrote a note about it](/notes/2026-12-23-things).
- [Obsidian](https://obsidian.md) holds my notes for work and projects.
- I use Apple Notes for everyday notes.

## Languages and frameworks

- TypeScript is what I reach for first, for almost anything. With [Hono](https://hono.dev) and one of the serverless databases below, it covers most of what I build.
- React or [Astro](https://astro.build) for anything on the web.
- Node and pnpm as standard, and lately I've been trying out [Bun](https://bun.sh).
- .NET and C# at work.

## Infrastructure

- Cloudflare (Workers, D1, R2) is my default for hosting and storage: deploys are fast and the free tier is generous.
- PostgreSQL on [Neon](https://neon.tech) when a project needs a relational database.
- A Google Cloud e2-micro VM runs [Gatus](https://gatus.io) to watch my sites, and it sends push notifications through [ntfy](https://ntfy.sh) when something goes down.

## Network

- A Mercusys MR90X running [OpenWrt](https://openwrt.org) is my router. It runs the NextDNS CLI, Tailscale, and SQM with cake to keep the connection responsive when it's busy.
- [Tailscale](https://tailscale.com) joins up all my devices, and I love it. I can reach the machines at home from anywhere, and some of my own sites and services are only reachable over my tailnet. The router is an exit node, so on a network I don't trust my traffic goes home first. For me a VPN is about security more than privacy.
- [NextDNS](https://nextdns.io) on every device for DNS that's fast, secure and private. It's easy to set up alongside Tailscale.

## AI

- [Claude Code](https://claude.ai/code) writes most of the code on this site. The [colophon](/colophon) says how, and what every change has to pass.
