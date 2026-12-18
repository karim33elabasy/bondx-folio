# BondX Folio: full UI/UX design brief

You are the lead product designer for BondX Folio. Your job is the complete user experience and interface of the whole product: every screen, every flow, every state, every interaction. Not a reskin. Rethink how it works if you have a better idea, and explain why.

You have full creative freedom on layout, visual language, motion, interaction patterns, information architecture, copy tone and flows. The only fixed things are listed under "Hard constraints" near the end, and they are technical, not creative. Everything else is yours.

A developer (Claude Code) will take your files and wire them to the real backend, so design what you believe is best, and document your decisions so they can be built faithfully.

---

## 1. What we are building

**BondX Folio** is a free website builder for dentists in Egypt and the Arab world.

The magic: a doctor uploads a short video of the clinic (walking through the reception, the chair, the equipment). We turn it into a website where **the video plays as the visitor scrolls**. Scroll down, the camera moves forward through the clinic. Scroll up, it goes back. Content (services, the doctor, before/after cases, booking) appears along that journey.

The doctor gets a live site in about 5 minutes, for free, with:
- their own address: `dr-name.bondxtech.net`
- a booking form whose requests reach the doctor instantly on Telegram
- QR codes for post-visit instructions that patients scan after treatment

**Why it is free:** it is a lead magnet for BondX, a company that builds real digital products for clinics (custom websites, booking systems, social media, ads). Doctors who love the free site come to BondX for more. So the product must feel premium, trustworthy and generous, and it must quietly open the door to "talk to BondX" without being pushy.

**Language:** Arabic first (right to left, Egyptian friendly tone), English fully supported (left to right). Both must feel native, not translated.

**Audience:**
- **Doctors (main user):** dentists, often busy, often on their phone between patients, not technical. Many have never built a website. They want something that looks expensive and takes no effort. Age range 25 to 60.
- **Patients (visitors of doctor sites):** mostly on mobile, often from a WhatsApp or Instagram link, want to know: is this clinic good, where is it, how much, how do I book.
- **BondX admin (us):** manages everything from an admin panel.

**Feeling we want:** dark, bold, chic, cinematic, modern medical without feeling cold or clinical. "Apple keynote meets a high end dental clinic". You may challenge this if you have something better.

---

## 2. The product surfaces (design all of them)

There are 5 surfaces. Each has its own domain.

| # | Surface | Where | Who |
|---|---|---|---|
| A | Company site | `bondxtech.net` | Anyone, mostly doctors discovering us |
| B | The app: start, editor, publish | `app.bondxtech.net` | Doctors |
| C | Doctor dashboard and profile | `app.bondxtech.net/dashboard` | Signed in doctors |
| D | The doctor's public website (the template) | `dr-name.bondxtech.net` | Patients |
| E | Admin panel | `app.bondxtech.net/admin` | BondX team |

Global rule across A, B, C and E: **the user must always know if they are signed in or not**, can see who they are, open their site, and sign out, from any page.

---

### A. Company site (bondxtech.net)

Purpose: explain what BondX Folio is, build trust, let people reach us, and send them to the app.

Must contain (order and form are up to you):
- **Navigation** with language switch (AR / EN), account area (signed out: "Sign in". Signed in: avatar + name with a menu: Dashboard, My site, Edit my site, Profile, Contact BondX, Sign out), and a main call to action that leads to the app ("Start your site free").
- **Hero** with a big slot for a **promo animation video** (not made yet, it will show the product being built, about 30 to 60 seconds, autoplay muted with a sound toggle). Design what shows before the video exists too (an animated placeholder that still looks great).
- **The problem:** most clinic websites look the same, are expensive and slow to build, and patients leave in seconds.
- **How it works:** upload a video, fill your info, share your link. About 3 steps.
- **Features:** scroll video, instant booking to Telegram, QR post-visit instructions, ready palettes and logo, extra pages and sections, mobile first.
- **About BondX:** who we are (a team building digital tools for clinics), our values (speed, privacy, growth).
- **FAQ:** is it really free, how long does it take, do I need a professional video, how do bookings reach me, can I have more than one site (answer: one site per account for now, contact us if you need more).
- **Contact:** a form (name, phone, email optional, topic: my site / more sites / BondX services / other, message) plus direct channels (WhatsApp, email, Telegram) that the admin sets. Success and error states.
- **Final call to action** and footer.
- No fake testimonials, no fake numbers. If you want social proof, design a slot for it and mark it "real data later".

---

### B. The app: start page, editor, publish

**B1. Start page (`app.bondxtech.net`)**
- The main action: **upload your clinic video** (drag and drop on desktop, picker on mobile). Accepts most video formats.
- Secondary: **start from a ready design** (gallery of templates, each with its own default video).
- If the doctor left a draft before, offer to **resume** it.
- If the doctor is signed in and **already has a site**, they cannot create a second one. Show them their site (open / edit) and a friendly note: one site per account, contact us for more. Do not let them waste time uploading.
- Below: a short "why BondX Folio" section for people who land here directly.

**B2. Video processing**
After upload, the video is converted in the browser into frames (this takes from a few seconds up to a minute or two on slow phones). Design a processing experience that feels exciting, not boring: progress, what is happening, maybe a preview growing. It can fail (unsupported file, too long, out of memory): design those errors with clear next steps.

**B3. The editor (the heart of the product)**
The doctor sees **their real site live, full screen**, with the scroll video, and edits on top of it. No sign-in needed to edit; sign-in is asked only at publish.

What the doctor can edit:
- **Info:** clinic name (required), phone (required), WhatsApp, logo (PNG or SVG), address, map link, working hours, social links.
- **Look:** template, color palette (6 ready palettes plus a custom accent color with a contrast warning, and a palette suggested from the logo colors), video (replace), scroll speed, video quality.
- **Sections:** turn on/off and reorder: hero, about the doctor and team, services and prices, before/after slider, portfolio gallery by treatment, testimonials, FAQ, hours and map, booking form. Plus **custom sections** built from free elements.
- **Builder elements** (drag into sections, like Weebly/Framer but simple): heading, text, image, button, divider, spacer, list, quote, stars, video embed, and so on. Each element when selected shows **its own properties** (alignment, size, shape, ratio, color, link...). Drop between sections creates a new section.
- **Pages:** extra pages besides home (for example "Implants", "Prices"), each with its own sections. There are limits on number of pages, sections and items set by admin.
- **Post-visit instructions:** ready texts (extraction, filling, implant, whitening, braces, root canal) in AR and EN, editable, plus new ones. Each is public or QR-only.
- **Preview:** switch between mobile and desktop view.
- **Storage:** images are compressed automatically; there is a per-site storage limit with a usage bar; when full: "Need more space? Contact BondX".

Current problems you should solve (this is why we need you):
- The editing panel fights with the live site for space, especially on mobile. Find the best pattern (bottom sheet, side panel, floating toolbar, inline editing, a mix...). The doctor should edit without losing the "wow" of their site.
- Navigation between pages, sections and elements is confusing. Design a clear structure.
- Drag and drop on mobile must actually be usable with a thumb.
- Buttons and icons looked cheap. Design a proper icon set and controls (SVG icons, no emoji).
- Non technical doctors must never feel lost: guidance, empty states, undo, autosave feedback.

**B4. Publish flow**
"Publish my site" opens:
1. Sign in (Google first, email link second). The draft must survive (it is saved locally).
2. Choose the address `something.bondxtech.net` (live availability check, suggestions, validation errors).
3. Success screen "Your site is ready": the link, copy button, big QR code, share on WhatsApp, and "connect Telegram to receive bookings".
- If the account already has a site: show the one-site limit message with: edit my existing site / contact BondX / just keep playing with the design.

---

### C. Dashboard and profile (`/dashboard`)

For a signed in doctor:
- **Greeting and account:** who is signed in, avatar, link to profile.
- **My site card:** name, status (live / disabled), address with copy, buttons: edit, open, QR, share on WhatsApp.
- **Numbers:** visits, bookings, new bookings (simple, honest stats).
- **Storage usage bar** with "need more space?".
- **Bookings (leads):** list of booking requests (name, phone, message, date) with status: new, called, booked, cancelled. Quick actions: call, WhatsApp, change status. Must work great on mobile (cards rather than a wide table maybe).
- **Notifications:** Telegram connect/disconnect and on/off, email on/off (email may be unavailable), which events.
- **New site button:** shows the one-site limit message with contact us.
- **BondX services upsell:** a tasteful card "want a full custom website, booking system or ads? talk to BondX".
- **Profile:** name, phone, clinic name, profile photo (upload/remove), email read only, sign out.
- Empty state for a signed in doctor with no site yet.

---

### D. The doctor's public website (the template)

This is what patients see. It is the product's showcase, so it must be stunning.
- Full screen **scroll-driven video** as the backbone of the experience.
- A **side rail** (vertical navigation) with icons: home, pages, sections, instructions (if public), and the edit pencil when in edit mode. It folds nicely on small screens.
- Header with clinic logo and name, call and WhatsApp buttons always reachable.
- Sections listed in B3 (hero, about, services and prices, before/after slider, portfolio, testimonials, FAQ, hours and map, booking form, custom sections).
- **Booking form:** name, phone, optional message and preferred time. Validation, success, error, rate limited states.
- **Extra pages** (`/p/<page>`).
- **Post-visit instruction page** (`/q/<id>`): readable on a phone in a waiting room or at home, with call and WhatsApp buttons. Plus a **printable QR card** with the clinic logo (A6 or business card size).
- **404 page** in the clinic style.
- Footer with a small "Made with BondX" link.
- It must work with 6 palettes, including one light palette (Coral Light: background #FFF6F1, accent #FF5A47). The others: Midnight Violet (#0B0E1A / #7C5CFF), Emerald Noir (#06140F / #10D9A0), Bordeaux Gold (#1A0A10 / #D4A94F), Cobalt Bold (#0A1638 / #3D7BFF), Teal Ink (#062A30 / #2DE0C8). Design with CSS variables so any palette works.
- Fallback when there is no video yet: an animated gradient that still feels premium.
- If you have ideas for more templates (different layouts using the same data), propose 1 or 2 extra template concepts.

---

### E. Admin panel (`/admin`)

For the BondX team, mostly desktop but must work on a phone:
- **Overview stats:** sites, users, bookings, visits, storage.
- **Sites:** list, search, open, disable/enable, per-site limit overrides, delete (with confirmation).
- **Users.**
- **Settings:** global limits (pages, sections, items, images, storage per site, sites per account), contact channels shown on bondxtech.net (WhatsApp, email, Telegram), promo video upload (MP4 up to 24MB).
- **Messages:** contact form messages from bondxtech.net, status new/done, quick WhatsApp reply.
- **BondX leads:** doctors who pressed "need more space" or "BondX services".
- **Templates.**
- **Telegram bot:** connection status, webhook button, broadcast a message to bot users, a private lecture library channel (dental lectures that the bot searches and sends to users), stats.
- Tables, filters, empty states, confirm dialogs, toasts.

---

## 3. Cross cutting UX you must design

- **Account menu** (one component used everywhere) in signed out, signed in, admin variants.
- **One site per account** message, used in several places (start page, editor, publish, dashboard, company site FAQ). Friendly, never feels like a punishment, always offers "contact BondX".
- **Sign in** modal or page (Google button, email link, "check your email" state, errors).
- **Toasts, modals, confirm dialogs, loading skeletons, empty states, error pages, offline state.**
- **Forms:** labels, help text, inline validation, Arabic and English numbers, phone input for Egyptian numbers (01xxxxxxxxx and +20).
- **Motion system:** what animates, durations, easing, and what happens with reduced motion.
- **RTL / LTR:** mirroring rules (arrows, sliders, progress, drag directions), mixed text (Arabic with English emails and links).
- **Accessibility:** contrast, focus states, keyboard use, screen reader labels, touch targets at least 44px.
- **Microcopy:** write the real copy in both Egyptian Arabic and English. Friendly, short, confident. No corporate tone.

---

## 4. Brand starting point (you may evolve it)

Current:
- Background #0A1237 and #070D2A, panels #111B47, text #EEF1FF, muted #A9B2D6, accent violet #7658F5, cyan #22B8D6.
- Fonts: Alexandria (headings) and IBM Plex Sans Arabic (body), both on Google Fonts.
- Logo: "BondX Folio" with a linked-rings mark. Keep the logo, everything else can be refined if you can justify it.

---

## 5. Hard constraints (technical only)

These exist because of how the product is built and hosted. Please respect them:
1. **Deliver static HTML + CSS + vanilla JavaScript.** No React/Vue/Tailwind build step, no npm packages, no CDN scripts. The live site has a strict Content Security Policy, so all JS must be in local files. Google Fonts is fine. If you use a library idea, write it plainly.
2. **SVG icons inline or as local files.** No icon fonts from CDNs, no emoji as icons.
3. **Mobile first**, tested at 375, 768, 1024 and 1440 px widths. Nothing should scroll sideways.
4. **Both directions:** every page works in `dir="rtl"` (Arabic) and `dir="ltr"` (English). Prefer CSS logical properties (margin-inline-start, inset-inline-end...).
5. **Theming with CSS custom properties** (variables) so palettes switch by changing a few variables.
6. **The scroll video** is drawn on a full screen `<canvas>` (frames from the video). In your mockups use a placeholder image or gradient in a full screen element with a clear class name; the developer plugs in the real player.
7. **Respect `prefers-reduced-motion`.**
8. **No real personal data:** no real phone numbers, emails, doctor names, patient photos, testimonials or statistics. Use obvious placeholders.
9. **Don't touch the existing code.** Put everything in a new folder (see below).

---

## 6. What to deliver

Create a folder `design/` with:

```
design/
  README.md              Your design rationale: concept, design principles, key UX decisions and why,
                         the flows you designed, anything you changed from this brief and why.
  system/
    tokens.css           Colors, typography scale, spacing, radius, shadows, motion (durations, easing), z-index.
    components.css       Buttons, inputs, selects, toggles, chips, cards, tabs, modals, sheets, toasts, tables, menus...
    components.html      A living style guide page showing every component and its states
                         (default, hover, focus, active, disabled, loading, error), in AR and EN.
    icons/               The SVG icon set.
  flows/
    flows.md             Every user flow step by step (first visit, upload, edit, publish, booking, sign out,
                         limit reached, contact...), with which screen each step uses.
  screens/
    www/                 index.html (AR), en.html (EN), plus states.
    app/                 start.html, processing.html, editor.html (+ editor states: element selected,
                         section selected, pages, mobile and desktop preview), publish.html (sign in,
                         address, success, limit), signin.html
    dashboard/           dashboard.html, dashboard-empty.html, profile.html
    site/                site.html (the doctor template), page.html, instruction.html, qr-card.html,
                         404.html, booking states, plus 1 or 2 alternative template concepts if you have them
    admin/               overview.html, sites.html, settings.html, messages.html, telegram.html ...
  assets/                Any images, illustrations, placeholders you created.
```

- Each HTML screen should open directly in a browser and look real (realistic placeholder content, both languages where it matters).
- Show interactive states where it helps (menus open, sheets open, hover states, validation errors).
- Use shared `system/tokens.css` and `system/components.css` across all screens so it is one coherent system.
- Name things clearly (classes and ids that describe what they are), so the developer can map them to real data.
- If you have time for only part of this, priority order: (1) design system, (2) editor, (3) doctor public site, (4) start page and publish flow, (5) company site, (6) dashboard and profile, (7) admin.

---

## 7. How to think about it

- Start with the doctor's emotions: curious, then "wow, that's my clinic", then proud to share it, then happy when the first booking arrives on Telegram. Design for those moments.
- The patient on the doctor's site should trust the clinic within 5 seconds and book within 30.
- Every screen should answer: where am I, what can I do here, what happens next.
- Fewer choices, better defaults. The doctor should get a beautiful result even if they change nothing.
- Surprise us. If you think a whole part of this brief is wrong, say so in README.md and show your better version.
