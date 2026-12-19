# BondX Folio — User Flows & Screen Map

Every flow shows step-by-step transitions, the exact screen file, and error/limit branches.

---

## Flow 1: First Discovery → Live Site (Happy Path)
1. **Company site discovery** (`screens/www/index.html` AR or `screens/www/en.html` EN)  
   - Hero promo animation video slot (muted autoplay + sound toggle / animated fallback).  
   - User clicks **ابدأ موقعك مجانًا / Start your site free**.
2. **Start page** (`screens/app/start.html` — `state-new`)  
   - Doctor drags/picks a clinic video (no sign-in required).  
   - *Alternative:* picks a ready template (Cinema Scroll / Editorial Split / Minimal Atelier).
3. **Browser video processing** (`screens/app/processing.html` — `p-run`)  
   - Live storyboard filmstrip + progress ring.  
   - Automatically advances to editor on 100%.
4. **Live Editor** (`screens/app/editor.html`)  
   - Doctor edits clinic info, logo, palette (6 presets + custom accent w/ contrast warning), sections, free elements, extra pages, and QR post-visit guides.  
   - Draft autosaves locally (`تم الحفظ محليًا`).  
   - Toggles Desktop/Mobile preview and clicks **نشر موقعي / Publish**.
5. **Publish flow** (`screens/app/publish.html`)  
   - Step 1 (`pub-auth`): Google sign-in first or email magic link. Local draft survives untouched.  
   - Step 2 (`pub-addr`): Choose `something.bondxtech.net` with live availability + suggestions.  
   - Step 3 (`pub-done`): Success card with link, copy button, big QR, share on WhatsApp, and CTA to **connect Telegram**.

---

## Flow 2: Resume Draft
1. Returning doctor opens `screens/app/start.html`.
2. Local draft banner appears at top (*"عندك مسودة محفوظة من قبل"*).
3. Clicking **استكمال المسودة** jumps straight to `screens/app/editor.html`. Clicking **مسح** clears local draft.

---

## Flow 3: Video Processing Error Recovery
On `screens/app/processing.html`:
- **Unsupported format** (`p-unsupported`): Suggest MP4/MOV or jump to a ready template.
- **Video too long** (`p-long`): Advise trimming to 15–60s for mobile load speed, or use a ready template.
- **Low browser memory** (`p-mem`): Suggest closing tabs, retrying at standard quality, or using a laptop/template.

---

## Flow 4: One-Site-Per-Account Limit (Consistent Everywhere)
- **Start page** (`screens/app/start.html` → `state-existing`): Stops upload before doctor wastes time; shows live site card + Edit / Open / Contact BondX.
- **Publish flow** (`screens/app/publish.html` → `pub-limit`): If an unauthenticated doctor builds a draft then signs into an account that already owns a site, offers: *Edit existing site / Contact BondX / Keep playing with draft*.
- **Dashboard** (`screens/dashboard/dashboard.html` → `#limitModal`): Pressing `+ موقع جديد` opens the friendly modal.
- **Company FAQ** (`screens/www/index.html#faq`): Explains one free site per account upfront.

---

## Flow 5: Patient Discovery → Booking → Telegram
1. Patient taps clinic link from WhatsApp/Instagram → `screens/site/site.html`.
2. Scrolls through full-screen scroll-video chapters (Services, Before/After slider, Gallery, Hours).
3. Mobile floating bottom bar keeps **Call**, **WhatsApp**, and **Book now** one thumb tap away.
4. Submits booking form (`#book`): handles **Success** (`b-ok`), **Error** (`b-err`), and **Rate limited** (`b-limit`).
5. Doctor receives instant Telegram notification + sees the lead card inside `screens/dashboard/dashboard.html` with Call, WhatsApp, and Status selector (`جديد / تم الاتصال / تم الحجز / ملغي`).

---

## Flow 6: Post-Visit QR Instructions
1. Doctor prints A6 or business-card size QR sheet from `screens/site/qr-card.html` (via `editor.html` → QR tab or `dashboard.html`).
2. Patient scans QR after treatment → lands on mobile-first `screens/site/instruction.html` (`/q/extraction`) with Call & WhatsApp buttons.

---

## Flow 7: Sign In / Out & Account Menu
- Every surface (A, B, C, E) renders the unified Account Menu component.
- Standalone sign-in: `screens/app/signin.html` (Google first, email link, `si-check`, `si-err`).
- Profile management & sign out: `screens/dashboard/profile.html`.
- Signed-in doctor with no site yet lands on `screens/dashboard/dashboard-empty.html`.

---

## Flow 8: Contact BondX & Admin Management
1. Visitor/doctor submits contact form on `screens/www/index.html#contact` (form / success / error states) or clicks *"Need more space?"* / *"Talk to BondX"*.
2. BondX team reviews messages and upsell leads in `screens/admin/messages.html`, manages sites/overrides/deletes in `screens/admin/sites.html`, configures global limits/channels/promo video in `screens/admin/settings.html`, and monitors bot webhook/broadcast/lecture library in `screens/admin/telegram.html`.
