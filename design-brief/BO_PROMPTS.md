# Bo on bondxtech.net: image and video prompts

Bo guides the doctor through six steps on bondxtech.net. Each step has one slot on the site. Every slot takes an **image** now and an optional **video** later.

Bo already appears in every slot, using poses from Drive. The new images and videos replace those poses with real scenes.

Every file name below is final. Send me the file with that name and I put it on the site. Nothing else needs to change.

| Slot | Where on the site | Image file | Video file | Shape |
|---|---|---|---|---|
| hero | Top of the page, beside the headline, on Midnight | `hero.png` | `hero.mp4` | Portrait 2:3 image, 9:16 video |
| hello | Step 1: "أهلًا يا دكتور" | `hello.png` | `hello.mp4` | Square image, 16:9 video |
| upload | Step 2: upload a video or photos | `upload.png` | `upload.mp4` | Square image, 16:9 video |
| design | Step 3: set up the clinic details | `design.png` | `design.mp4` | Square image, 16:9 video |
| share | Step 4: publish and share the link | `share.png` | `share.mp4` | Square image, 16:9 video |
| booking | Step 5: receive bookings | `booking.png` | `booking.mp4` | Square image, 16:9 video |
| grow | Step 6: follow up and grow | `grow.png` | `grow.mp4` | Square image, 16:9 video |
| cta | Final call to action band, on Midnight | `cta.png` | none | Square image |

**Order:** make the eight images first. Then make each video from its own image, with the image as the first frame, so Bo looks the same in both.

---

## 1. Images

### How to use

1. Open a new chat in your image tool (Nano Banana in Gemini or Flow, or ChatGPT).
2. Attach the three reference sheets from Drive:
   - `BondX-Ref-01-Bo-Character.png` (08_Mascot, Bo)
   - `BondX-Ref-02-Logo-and-Colours.png` (01_Logos)
   - `BondX-Ref-03-Typography.png` (04_Typography)
3. Send the master prompt once.
4. For each image, attach the pose file named beside it (from 08_Mascot, Bo) and send its prompt.
5. If Bo starts to drift after many images, open a new chat and repeat steps 2 and 3.

### Master prompt (send once per chat)

```
You are the 3D illustrator for BondX, a growth platform for dental clinics. These images go on our website bondxtech.net, where our mascot Bo guides a dentist step by step. I attached:
1) Bo's character sheet. Bo must look exactly like it in every image.
2) Our logo and colour palette.
3) Our typography sheet (for reference only; these images have no text).

Rules for every image in this chat:
- Look: soft, clean, premium 3D render, like a high-end toy or clay render. Rounded shapes, matte surfaces, soft studio lighting, soft contact shadows, very few props, calm healthcare-tech mood.
- Bo: glossy deep-navy sphere head with NO face (no eyes, no mouth, no nose). Only the BondX link icon on the front: two rounded squares at 45 degrees, interlocked, left link white, right link cyan #14B8D5. Matte navy fleece hoodie (hood down) and joggers #14275A, cyan drawstring tips, a small cyan stitch on the hem and cuffs, navy gloves, white sneakers with a cyan heel tab. Big head (about one third of his height), short chunky body. He shows emotion only with his body and hands. He is the only character in the image.
- When I attach a pose file, copy only Bo's body pose from it, not its props or background.
- Colours: Midnight #0A1030, Navy #14275A, Ice White #F4F8FF and white as the base; Electric Blue #2D74F5 for accents; Cyan #14B8D5 for small highlights only; Slate #64748B for neutral details. No other colours: no gold, green, wood, warm or yellow light, red, pink, pastel or purple.
- NO text anywhere: no letters, words, numbers, logos or watermarks. Screens, cards and papers show simple brand graphics only (rounded UI blocks, icons, check marks, progress bars, calendar grids, chat-bubble shapes, small tooth symbols), never a blank screen.
- No real people, no faces, no dental chairs, no medical instruments, no blood.
- Leave generous empty space around Bo and the props. Nothing touches the edges of the image.

Reply "Ready" and wait for my first prompt.
```

### Background rules

- **Step images (hello to grow):** plain flat Ice White #F4F8FF background with only a soft contact shadow. This blends into the site's step cards. A transparent PNG is even better if your tool can make one.
- **hero and cta:** deep Midnight #0A1030 background with a soft Electric Blue glow behind Bo. These sit on the dark bands of the site.

### Image prompts

**hero.png**, portrait 1024x1536 (2:3). Attach `Bo-Hero.png`.
```
Bo stands full body in a confident three-quarter view, one hand open and presenting toward the side of the frame as if saying "let me show you", the other hand relaxed in his hoodie pocket. Behind him floats a small, softly glowing browser window showing a dental clinic website made of rounded UI blocks, a small tooth symbol and an Electric Blue booking button shape, tilted slightly toward the viewer. Background: deep Midnight #0A1030 with a soft Electric Blue #2D74F5 rim light and glow behind Bo, fading to dark at the edges. Bo's full body fits with about 10% empty space above his head and below his sneakers. No text.
```

**hello.png**, square 1024x1024. Attach `Bo-Hello.png`.
```
Bo stands in the centre, waving hello warmly with one raised open hand, his body leaning slightly forward in a friendly, welcoming way. Beside his shoulder floats a small white rounded chat bubble with three Electric Blue dots, and at his feet sits a tiny glossy white tooth symbol with a cyan sparkle. Plain flat Ice White #F4F8FF background, soft contact shadow. No text.
```

**upload.png**, square 1024x1024. Attach `Bo-Point-right.png`.
```
Bo holds a modern phone upright in both hands as if filming. From the phone screen, a gentle stream of small rounded photo cards flows into a large floating browser window beside him. The cards show simple shapes of a clinic room, a smile and a before-and-after split tooth icon. The browser window shows the cards arranged as a vertical scrolling strip with an Electric Blue progress bar. Plain flat Ice White #F4F8FF background, soft contact shadow. No text.
```

**design.png**, square 1024x1024. Attach `Bo-Thinking.png`.
```
Bo stands beside a large floating website mockup, one hand on his chin as he thinks, the other hand placing a round colour swatch onto the mockup. Three swatches float near him: Navy, Electric Blue and Cyan. On the mockup are two small rounded doctor profile cards with simple person silhouette icons, a services list made of rounded bars, and a tooth symbol. Plain flat Ice White #F4F8FF background, soft contact shadow. No text.
```

**share.png**, square 1024x1024. Attach `Bo-Messaging.png`.
```
Bo holds his phone up proudly toward the viewer with one hand and gives a small wave with the other. Above the phone floats a glowing chain-link icon in white and cyan, the same shape as the BondX link icon. Small rounded chat bubbles and tiny phone screens float out from it in an arc, as if the link is being shared with many patients. Plain flat Ice White #F4F8FF background, soft contact shadow. No text.
```

**booking.png**, square 1024x1024. Attach `Bo-Booking.png`.
```
Bo holds a large rounded calendar card with a cyan check mark on one day, and points at it happily. A white paper-plane notification bubble flies toward him with a soft cyan trail, and a small Electric Blue bell icon glows beside it, as if a new booking just arrived. No app logos. Plain flat Ice White #F4F8FF background, soft contact shadow. No text.
```

**grow.png**, square 1024x1024. Attach `Bo-Growth.png`.
```
Bo holds a small printed card with an abstract QR-style square pattern in Navy, not a real scannable code, and gives a thumbs up with his other hand. Behind him rises a simple 3D bar chart in Electric Blue and Cyan with an upward arrow, and three small tooth symbols with cyan check marks float above the bars. Plain flat Ice White #F4F8FF background, soft contact shadow. No text.
```

**cta.png**, square 1024x1024. Attach `Bo-Thumbs-up.png`.
```
Bo stands full body giving a big confident thumbs up, chest out and very proud, with tiny cyan sparkles around his raised hand. Deep Midnight #0A1030 background with a soft Electric Blue glow behind him. Full body with empty space around him. No text.
```

### Fixes (send in the same chat, one per message)

| Problem | Send this |
|---|---|
| Bo has a face | Remove every facial feature from Bo. His head is a smooth glossy navy sphere with only the white and cyan link icon, as in the character sheet. |
| Icon on Bo's head is wrong | Redraw only the icon on Bo's head to match the character sheet: left link white, right link cyan, interlocked with clean cuts. |
| Text or numbers appeared | Remove every letter, word and number. Screens and cards keep only icons and shapes. |
| Colours drifted warm or purple | Make the light cool and neutral. Use only navy, ice white, electric blue and a touch of cyan. |
| Background not plain | Make the background a plain flat #F4F8FF with only a soft contact shadow under Bo. Change nothing else. |
| Bo looks pasted on | Render Bo in the same lighting as the props, standing on the ground, with a soft contact shadow. |

---

## 2. Videos

Make each video in **Google Flow (Veo)** with **Frames to Video**.

- Put the matching image as the **first frame** and the **same image again as the last frame**. The clip then loops on the site with no jump.
- Length 8 seconds.
- 16:9 for the six steps and 9:16 for the hero.
- Sound is not needed, because the site plays videos muted.
- **Keep Bo inside the middle 60% of the frame.** The site crops the video edges to fit each step card.

**Rules to put at the start of every video prompt:**
```
Soft premium 3D animation in the exact style of the first frame. Bo keeps exactly the same look throughout: faceless glossy navy sphere head with the white and cyan link icon, navy hoodie and joggers, white sneakers. Locked camera, no cuts, no zoom jumps, smooth gentle motion, calm and friendly. No text, no logos, no new characters. The last frame matches the first frame exactly so the clip loops seamlessly.
```

**hero.mp4** (9:16, first and last frame `hero.png`)
```
Bo turns slightly toward the viewer and gives a small friendly wave, then opens his hand to present the floating clinic website beside him. The website window gently bobs and its booking button pulses once with a soft Electric Blue glow. The blue rim light behind Bo breathes slowly. Bo returns to his starting pose.
```

**hello.mp4** (16:9, first and last frame `hello.png`)
```
Bo waves hello twice with a cheerful little bounce in his knees. The chat bubble beside him pops in with a soft spring, its three dots pulse one after another, then it settles. The small tooth at his feet gives a cyan sparkle. Bo lowers his hand back to the starting pose.
```

**upload.mp4** (16:9, first and last frame `upload.png`)
```
Bo taps his phone once. Photo cards float smoothly out of the phone one by one and glide into the browser window, where they line up into a vertical strip. The Electric Blue progress bar fills from empty to full, a cyan check mark pops in, and Bo gives a small satisfied nod. The cards fade back so the scene returns to the starting frame.
```

**design.mp4** (16:9, first and last frame `design.png`)
```
Bo taps his chin, then picks up the Electric Blue swatch and places it on the website mockup. The mockup's header and button smoothly change to that colour with a soft ripple. A doctor profile card slides into place next to the first one. Bo steps back and looks pleased, then the scene eases back to the starting frame.
```

**share.mp4** (16:9, first and last frame `share.png`)
```
Bo lifts his phone a little higher. The glowing link icon above it pulses, and small chat bubbles and tiny phone screens fly out in a smooth arc, one after another, each lighting up with a cyan check when it lands. Bo gives a small wave, and everything settles back to the starting frame.
```

**booking.mp4** (16:9, first and last frame `booking.png`)
```
The paper-plane notification glides in along its cyan trail and touches the calendar card. The bell rings with a small wobble and a soft Electric Blue glow, and the cyan check mark on the calendar pops. Bo does a happy little bounce and points at the calendar, then returns to the starting pose.
```

**grow.mp4** (16:9, first and last frame `grow.png`)
```
The bar chart behind Bo grows taller bar by bar and the arrow rises with it. The small tooth symbols above get their cyan check marks one by one. Bo raises the QR card a little and gives a confident thumbs up. The chart gently eases back to its starting height so the clip loops.
```

### Video fixes

| Problem | Do this |
|---|---|
| Bo grows a face or changes shape | Regenerate and add: "Bo's head never changes: a smooth faceless sphere with only the link icon." |
| The camera moves too much | Add: "Locked-off tripod camera, the frame never moves." |
| The loop jumps at the end | Make sure the same image is both the first and the last frame. |
| Text or numbers appear on screens | Add: "Screens show only shapes and icons, no letters or numbers." |

---

## Sending me the files

Send the images and videos with the file names above, in one batch or one at a time. For each file I will:

- Compress it for fast loading: WebP for images, and a light MP4 with a poster frame for videos.
- Put it in its slot. Videos play only while they are on screen, and are paused for visitors who turn off motion.
- Check it on phone and desktop, in Arabic and English, and then publish.

If an image comes back with a plain Ice White background, I blend it into the step card myself.
