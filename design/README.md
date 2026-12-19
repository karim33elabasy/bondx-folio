# BondX Folio — Complete UI/UX Design Package

**Concept:** *Quiet Cinema, Clinical Precision*  
**Delivered as:** Pure static HTML + CSS + vanilla JS (zero build step, zero npm/CDN scripts, strict CSP compliant, inline/local SVG icons, full Arabic RTL & English LTR).

---

## 1. Visual Concept & Principles

BondX Folio sits at the intersection of an **Apple keynote product reveal** and a **modern high-end dental studio** — dark, deep obsidian-indigo surfaces (`#05091D` / `#070D2A` / `#0F1842`), controlled translucent glass panels, crisp Alexandria + IBM Plex Sans Arabic typography, and restrained violet/cyan light cues (`#7658F5` → `#22B8D6`).

### Five Design Principles
1. **Protect the "Wow" Moment:** The clinic's scroll-driven video is always the hero — never buried behind cluttered chrome or heavy sidebars.
2. **Trust in 5 Seconds, Book in 30:** Every patient landing from Instagram or WhatsApp immediately sees clinic identity, call, WhatsApp, and booking CTA without hunting.
3. **Zero-Anxiety Defaults:** Non-technical doctors get an impressive site even if they change almost nothing. No account required to upload or edit.
4. **Thumb-First Mobile Craft:** Every interactive target is at least `44px`, reordering uses explicit `↑ ↓` buttons alongside visual drag affordances, and mobile editing uses an expandable bottom sheet.
5. **Generous Upsell, Never Punishment:** The one-site-per-account limit is framed as *"your free site is already live"* with direct routes to edit it or talk to BondX for multi-branch/custom builds.

---

## 2. Key UX Problems Solved & Rethinks

| Brief Challenge | Our Solution | Screen |
|---|---|---|
| Editing panel fights with the live site | **Adaptive Studio Chrome:** Floating top island bar + compact 68px contextual dock rail + collapsible 336px Inspector Drawer on desktop (`Esc`/× gives 100% pure live preview). On mobile (`<1024px`), switches to a bottom dock + expandable bottom sheet keeping the video visible above. | `screens/app/editor.html` |
| Confusing hierarchy between pages/sections/elements | **Live Breadcrumb + Direct Inline Selection:** Clicking any section or element highlights it with a violet ring, shows a floating micro-toolbar (`↑ ↓ ◌ ×`), and updates the Inspector breadcrumb (`الرئيسية › الخدمات › عنوان`). | `screens/app/editor.html` |
| Thumb drag & drop fails on mobile scroll | **Explicit 44px `↑ ↓` reorder controls** inside every section/item row — reliable on touchscreens without fighting vertical scroll. | `screens/app/editor.html` |
| Cheap buttons & icons | **50 uniform 24×24 stroke SVG icons** (`1.75px` stroke, rounded caps) saved in `system/icons/` and inlined cleanly with zero emoji or icon fonts. | `system/icons/` |
| Boring video frame conversion wait | **Live Storyboard Filmstrip** filling up with extracted frames + percentage ring + reassuring copy, plus dedicated recovery states for *unsupported*, *too long*, and *out of memory*. | `screens/app/processing.html` |
| Doctor wastes time uploading with an existing site | **Immediate Guard on Start Page:** Signed-in doctors who already own a site see their live site card + Edit / Open / Contact BondX before the dropzone. | `screens/app/start.html` |
| Mobile booking tables feel cramped | **Card-based booking leads** with instant Call, WhatsApp, and Status dropdown actions. | `screens/dashboard/dashboard.html` |

---

## 3. Extra Template Concepts Proposed

Beyond the default **Cinema Scroll** (`screens/site/site.html`), two additional layouts use the exact same clinic data and CSS variables:
1. **Editorial Split** (`screens/site/template-editorial.html`): 50/50 split viewport pairing a sticky scroll-video pane with calm magazine-style reading — showcased in **Coral Light**.
2. **Minimal Atelier** (`screens/site/template-atelier.html`): Centered gallery layout with wide negative space and a framed video window — showcased in **Bordeaux Gold** for cosmetic/veneer boutiques.

---

## 4. Technical Handoff Notes (for Claude Code)

- **Scroll-video `<canvas>` mount point:** Replace `<img id="scrollSceneImg" class="scroll-video-canvas">` in `screens/site/site.html` with your `<canvas class="scroll-video-canvas">`. Leave `.scroll-video-fallback` behind it so clinics with no video still display the premium palette-aware gradient.
- **Theming:** Switch all 6 clinic palettes by setting `data-palette` on `<html>` or `#edCanvasFrame` (`midnight-violet`, `emerald-noir`, `bordeaux-gold`, `cobalt-bold`, `teal-ink`, `coral-light`).
- **Direction & Mixed Text:** Always wrap URLs, emails, handles, and phone numbers in `.bidi-ltr` (`direction: ltr; unicode-bidi: isolate;`). All layout CSS uses logical properties (`margin-inline`, `inset-inline-end`, `border-inline-start`).
- **Zero Inline JS:** All interactivity lives in `system/ui.js` and page-specific `.js` files to satisfy strict CSP headers and work directly over `file://`.
- **Motion & Accessibility:** `prefers-reduced-motion: reduce` collapses all transitions/animations in `system/tokens.css`. Focus rings use `:focus-visible` with high-contrast accent outline.
- **Icons:** Standalone SVGs live in `system/icons/`; screens inline paths directly so `file://` preview works without CORS fetch errors.
- **No Fake Data:** All numbers, testimonials, emails, phones, and clinic names are obvious placeholders (`—`, `Real data later`, `doctor@example.com`, `+20 100 000 0000`).

---

## 5. Folder Map

- `system/tokens.css` — Tokens, 6 palettes, typography, motion, z-index, reduced motion.
- `system/components.css` — Full shared component library.
- `system/ui.js` — Shared vanilla JS (menus, modals, sheets, toasts, tabs, palettes, AR/EN toggle, slider, copy, offline).
- `system/components.html` — Living interactive style guide.
- `system/icons/` — 50 geometric SVG icons + BondX linked-rings logo mark.
- `assets/placeholders/` — 7 local architectural SVG clinic & QR/case placeholders.
- `flows/flows.md` — Step-by-step user flows mapped to screens.
- `screens/www/` — Company site (`index.html` AR, `en.html` EN).
- `screens/app/` — `start.html`, `processing.html`, `editor.html`, `publish.html`, `signin.html`.
- `screens/dashboard/` — `dashboard.html`, `dashboard-empty.html`, `profile.html`.
- `screens/site/` — `site.html`, `page.html`, `instruction.html`, `qr-card.html`, `404.html`, `template-editorial.html`, `template-atelier.html`.
- `screens/admin/` — `overview.html`, `sites.html`, `settings.html`, `messages.html`, `telegram.html`.
