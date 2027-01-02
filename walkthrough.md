# Security Summary

This release adds layered security hardening, authentication safeguards, and performance optimizations across the server, client, and Firestore database rules.

| Area | Protection Added |
| :--- | :--- |
| Server & Directory Spoofing | `server.ts` disables server fingerprinting, sets strict security headers (MIME sniffing protection, referrer policy, permissions policy, popup-safe COOP), blocks path-traversal sequences (`..`, `%2e%2e`, encoded slashes), dotfiles (`.env`, `.git`), and scanner probes (`/wp-admin`, `/phpinfo`, etc.), and enforces `dotfiles: 'deny'` static serving. |
| Rate Limiting | Per-IP sliding-window rate limiter on `server.ts` plus client-side action throttling for sign-in, password resets, email verification resends, and comment submission. |
| Authentication & Email Handling | All email inputs are automatically trimmed and lowercased (both live in the form and before calling Firebase Auth or chef allowlist checks). Added email/password sign-in, sign-up with password strength checks, password reset links with generic enumeration-safe responses, and an email verification gate before private couple data loads. |
| Database Rules & Data Validation | `firestore.rules` validates hex colors, safe image URLs (relative `/assets/` without traversal or base64 JPEG/PNG/WEBP/GIF data URLs), reaction lists, ingredient lists, and requires verified emails for invite lookups. `handleFirestoreError` returns clean user-facing messages instead of raw account/database dumps. |
| Image Upload Hardening | Uploads enforce an explicit JPEG/PNG/WEBP/GIF allowlist, a 10 MB limit, and binary magic-byte header inspection to reject disguised HTML/SVG/script files. File inputs are restricted to matching MIME types. |
| Content Security Policy | `index.html` declares a restrictive CSP covering Firebase Auth/Firestore, Google Fonts, and safe `data:`/`blob:` image rendering without breaking iframe preview hosting. |
| Dependency Health | Production dependency audit (`npm audit --omit=dev`) reported **0 known vulnerabilities** across 246 packages. |

## Performance & Scalability Upgrades

- **Composite Indexes**: Added `firestore.indexes.json` covering searched and sorted fields across `journals`, `posts`, `comments`, `favThings`, `album`, `bucket`, `cookbook`, `letters`, and `frames`.
- **N+1 Query Fixes**: Eliminated redundant sequential reads during starter seeding (now gated by a persistent seed sentinel and parallelized with `Promise.all`) and removed redundant pre-write `getDoc` calls when updating existing partner profiles or keepsake frames.
- **Caching**: Two-tier in-memory and bounded `localStorage` cache (`src/lib/cache.ts`) for rarely-changing couple settings, profiles, members, frames, and comment threads — cleared automatically on sign-out.
- **Lazy Loading**: All 20 `<img>` elements across the app use `loading="lazy"` and `decoding="async"`, with URL sanitization applied at render time.
- **Optimistic UI**: Immediate screen updates with automatic rollback on error for post reactions, comments (posts and cookbook dishes), bucket list toggles, album favourites, dish star ratings, letter pins, keepsake frame edits, space settings edits, and deletions.
- **Smooth Scroll & Motion**: Integrated Lenis smooth scrolling wired to GSAP's ticker and `ScrollTrigger` reveals, respecting `prefers-reduced-motion` and modal scroll containers (`data-lenis-prevent`).

## PoC Verification

| Check | Input / Scenario | Observed Result |
| :--- | :--- | :--- |
| Path Traversal & Dotfile Probe | Request paths containing `../`, `%2e%2e`, `.env`, `.git`, or `/wp-admin` | Matched and rejected with `400` / `403` in `server.ts` before static or SPA fallback handlers run. |
| Case-Normalized Email & Exclusive Access | `Musamdpu@gmail.com` entered on sign-in, password reset, and BBB access check | Normalized to `musamdpu@gmail.com` automatically in form state, Auth requests, and `isChefEmail`. |
| Disguised Image Upload | Uploading an SVG or HTML file renamed to `.jpg` | Rejected by magic-byte header check in `src/lib/imageUtils.ts` before rendering or upload. |
| Unsafe Image URL Rendering | Storing a `javascript:` or traversal URL as a photo source | Stripped to `""` by `sanitizeSafeImageUrl` client-side and rejected by `isSafeMediaUrl` in `firestore.rules`. |
| Unverified Account Access | Signing up with email/password before clicking the inbox link | Blocked by `EmailVerificationGate` in the UI and rejected by `isVerified()` checks in `firestore.rules`. |
| Firestore Rules & Static Audit | `npx eslint firestore.rules` and `npm audit --omit=dev` | Both passed cleanly (`0` rule errors, `0` production dependency vulnerabilities). |

## Manual Deployment Steps

1. **Enable Email/Password Auth**: In Firebase Console → Authentication → Sign-in method, enable **Email/Password** so email sign-in, sign-up, and password reset work alongside Google sign-in.
2. **Deploy Firestore Indexes**: Run `firebase deploy --only firestore:indexes` so composite indexes are built in the database.
3. **Edge Firewall / Bot Protection**: App-level rate limiting and headers protect this server directly, but network-level DDoS protection, WAF rules, and automated bot filtering require placing your custom domain behind **Cloudflare** or **Google Cloud Armor** and enabling **Firebase App Check**.
