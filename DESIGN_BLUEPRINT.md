# Reference Research & Complete Design Blueprint

**Status:** Approved Session 1 Design Blueprint — Ready for Session 2 Architecture & Implementation

**Labels used throughout**
- **OBSERVED**: our browser agents looked at it directly during this session (live page, its CSS or a screenshot on the page).
- **INFERRED**: my reading of what we saw.
- **RECOMMENDED**: my proposal for our site.

> [!IMPORTANT]
> **Research coverage and limits.**
> - **Fully inspected (17 of 25 case studies, 14 clients)**: each case-study page was scrolled end to end, its screenshots were looked at, and the linked live site was checked at 1440px and 390px, including inner pages.
> - **Not inspected (8 case studies).** These batches were cancelled twice, then dropped at your request: Cohen Murison Law, TLH Advocates, IndiaLaw, ABS Partners, Bait Al Qanoon, Atharkhan.com, CIPL and Sonia Gehlot Studio. I make **no claims** about them beyond their archive-card titles.
> - **How we got the values.** The browser could not run `getComputedStyle`, so the agents read fonts and colours from inline `<style>` blocks, CSS variables and stylesheets. Values they had to estimate by eye are marked "est."
> - **What I checked myself.** Apart from the Konan & Spade archive and homepage, I could not open the agents' screenshots myself. Those observations come from the agents' structured reports.

---

## 1. Executive summary

**What makes Konan & Spade (K&S) work strong** (INFERRED from 17 inspected projects):
1. **Discipline over decoration.** The best projects (Luthra, Vardharma, Eqantech, SBM) use one neutral pair of colours that alternate (dark band and paper band), **one** saturated accent kept for actions, 1px hairlines instead of shadows, and a strict type pairing.
2. **Serif authority plus sans function.** The most premium sites pair an editorial serif for headlines with a clean sans for UI: Vardharma uses Libre Caslon + DM Sans, Luthra uses Playfair + Source Serif, CorpBuddy uses Source Serif 4 + Manrope.
3. **Information architecture built for search intent.** Pages are organised around what people search for (practice pages, city pages, guides with a table of contents and FAQs). Articles drove 23% of KSK's corporate enquiries.
4. **Proof instead of hype.** Eqantech has "Show the source for this figure" disclosures, NYNJ has real credits, and Ocean Global has "Project snapshot" spec tables.
5. **Speed as part of the design.** Several flagship builds are **Astro** sites (Luthra, Vardharma, NYNJ Sound, Zenith), which is exactly our stack. Their PageSpeed scores are in the 90s.
6. **Where they get weaker:** floating widget clutter (WhatsApp, chat, cookie and language pills overlapping text on mobile), entry modals, low-contrast translucent dropdowns, countdown-driven urgency (Zenith), and images that are missing or fail to load.

**My single recommendation (RECOMMENDED): "The Daily Edition."** Our site should feel like a well-edited **shopping newspaper**:
- a warm paper canvas, ink-dark text and **one indigo accent**;
- a **Newsreader serif** for headlines and **Inter** for everything functional;
- a homepage that reads like **today's front page** (dateline, lead story, an editor's pick, verified deals, then guides and comparisons);
- product cards that carry an **editor's one-line reason** and a **"checked X ago" timestamp** instead of stickers and timers.

Every element is designed to stay honest, fast and static.

---

## 2. Case-study inventory

Archive (OBSERVED): https://konanspade.com/casestudies/ has 25 cards in one grid, with no pagination or filters.

| # | Project | Category | Case study | Live site | Status | Relevance to us |
|---|---|---|---|---|---|---|
| 1 | Luthra and Luthra | Tier-1 Indian law firm | [link](https://konanspade.com/lma/case-study/luthra-and-luthra-website/) | https://luthra.com/ | ✅ Inspected | ★★★★★ |
| 2 | Vardharma Law | Boutique Delhi law firm | [link](https://konanspade.com/lma/case-study/vardharma-law-website-rebrand/) | https://vardharmalaw.com/ | ✅ Inspected | ★★★★★ |
| 3 | KSK — Authority SEO | Indian law firm (SEO) | [link](https://konanspade.com/lma/case-study/king-stubb-kasiva-authority-seo/) | https://ksandk.com/ | ✅ Inspected | ★★★ (information architecture) |
| 4 | KSK — Website Revamp | Indian law firm (performance) | [link](https://konanspade.com/lma/case-study/king-stubb-kasiva-website-revamp/) | https://ksandk.com/ | ✅ Inspected | ★★ |
| 5 | Acuity Law — UX-First | Mumbai law firm | [link](https://konanspade.com/lma/case-study/acuity-law-ux-first-website/) | https://acuitylaw.co.in/ | ✅ Inspected | ★★★ |
| 6 | Acuity Law — Revamp | Mumbai law firm | [link](https://konanspade.com/lma/case-study/acuity-law-website-revamp/) | https://acuitylaw.co.in/ | ✅ Inspected (one body image would not render) | ★★ |
| 7 | Step Up For Students | US education non-profit | [link](https://konanspade.com/step-up-for-students-white-label-development/) | https://www.stepupforstudents.org/ | ✅ Inspected | ★★ |
| 8 | NYNJ Sound | Audio services | [link](https://konanspade.com/nynj-sound-website-rebuild/) | https://nynjsound.com/ | ✅ Inspected | ★★★★ (Astro, mobile) |
| 9 | AWWT | Travel / DMC | [link](https://konanspade.com/awwt-website-care/) | https://awwt.com.au/ | ✅ Inspected | ★★ |
| 10 | Eqantech | Managed IT (B2B) | [link](https://konanspade.com/eqantech-website-design/) | https://eqantech.com/ | ✅ Inspected | ★★★★ |
| 11 | Zenith School of Foreign Languages | Indian education | [link](https://konanspade.com/zenith-school-of-foreign-languages-seo/) | https://zenithschoolofforeignlanguages.com/ (domain derived; the case study gives no link) | ✅ Inspected | ★★★★ (commerce patterns, with cautions) |
| 12 | SBM Packaging | Industrial B2B | [link](https://konanspade.com/sbm-packaging-website/) | https://sbmpackaging.com.au/ | ✅ Inspected | ★★★★ |
| 13 | VSD & Associates | CA firm (India) | [link](https://konanspade.com/new-visual-identity-website-for-vsd-associates-ca-firm/) | https://vsda.in/ (derived; `www.` failed SSL) | ✅ Inspected | ★★ |
| 14 | Pulpcraft | Sustainable tableware maker | [link](https://konanspade.com/sustainable-tableware-website-development-pulpcraft/) | https://pulp-craft.com/ | ✅ Inspected | ★★★★ (guides, catalogue) |
| 15 | CorpBuddy | Indian compliance platform | [link](https://konanspade.com/corpbuddys-growth-with-a-modern-high-performance-website/) | https://corpbuddy.in/ | ✅ Inspected | ★★★★ |
| 16 | Ocean Global — Revamp | Geosynthetics maker | [link](https://konanspade.com/a-website-revamp-for-geosynthetic-manufacturer-ocean-global/) | https://oceangeosynthetics.com/ | ✅ Inspected ("Before" image would not render) | ★★★★ |
| 17 | Ocean Global — Lead Gen | Same client | [link](https://konanspade.com/ocean-global-lead-generation/) | https://oceangeosynthetics.com/ | ✅ Inspected | ★★★ |
| 18 | Cohen Murison Law | Toronto law firm | [link](https://konanspade.com/lma/case-study/cohen-murison-law-website/) | — | ⛔ Not inspected | — |
| 19 | TLH Advocates | Hyderabad law firm (SEO/GEO) | [link](https://konanspade.com/lma/case-study/tlh-advocates-seo-geo/) | — | ⛔ Not inspected | — |
| 20 | IndiaLaw | Indian law firm (SEO) | [link](https://konanspade.com/lma/case-study/indialaws-39000-click-a-month-from-legal-seo-precision/) | — | ⛔ Not inspected | — |
| 21 | ABS Partners | UAE law firm (SEO) | [link](https://konanspade.com/lma/case-study/abs-partners-legal-seo/) | — | ⛔ Not inspected | — |
| 22 | Bait Al Qanoon | Omani law firm | [link](https://konanspade.com/lma/case-study/bait-al-qanoon-seo-linkedin/) | — | ⛔ Not inspected | — |
| 23 | Atharkhan.com | Family law practice | [link](https://konanspade.com/lma/case-study/atharkhan-com-redesign/) | — | ⛔ Not inspected | — |
| 24 | CIPL | Industrial group | [link](https://konanspade.com/high-performance-website-development-for-cipl-group/) | — | ⛔ Not inspected | — |
| 25 | Sonia Gehlot Studio | Architecture portfolio | [link](https://konanspade.com/sonia-gehlot-portfolio-website/) | — | ⛔ Not inspected | — |

> [!NOTE]
> Among the uninspected projects, judging only by archive titles, **Atharkhan** ("Premium Rebrand") and **Sonia Gehlot** (portfolio) are the most likely to hold more visual lessons. If you want, a short follow-up session can cover them before implementation.

---

## 3. Individual case-study observations

Projects are grouped by how useful they are to us. **Tier A** gets full detail. Tier B and Tier C are condensed.

### 3.0 The reference agency site itself: konanspade.com (OBSERVED)
- **Header.** Fixed, with a 12px backdrop blur. It **hides when you scroll down and comes back when you scroll up**, and shrinks from 73px to 56px. It has a serif SVG wordmark, five nav items and a lowercase CTA, "↗ let's talk.", with an orange arrow and a trailing full stop.
- **Type.** Manrope (display, weight 800, letter-spacing −0.025em, `clamp()` sizing) with DM Sans for body (line-height 1.65). Headings end with an **orange full stop** ("Case studies.", "Work with us.").
- **Colour.** Black `#000000` bands alternate with light `#F7F7F9` bands. Ink is `#0E1620`, body text `#3C4654`, muted text `#6B7480`, and **one accent, `#F1510E`**.
- **Archive grid.** `repeat(auto-fill, minmax(18rem,1fr))` with a 20px gap, giving 4 columns at 1440px and 1 column at 390px. Cards have a 14px radius, 1px border, **16:9 thumbnails** and an uppercase "Case study" badge (0.7rem, tracking 0.11em). On hover the border turns orange, the card lifts 3px and the shadow deepens.
- **Case-study template.** Breadcrumb → hero with the client, the live-site link and a featured mockup → long-form sections → a **sticky "Contents" and "Get in touch" sidebar** → "More case studies" carousel → service tags → CTA → black footer.
- **Mobile.** Below 992px the menu becomes a full-width dropdown drawer. Below 640px the floating "let's talk." pill shrinks to a 48px icon.
- **Lesson (INFERRED).** The agency's own system has a single accent, a hairline card grid, trailing-dot headlines and a smart-hide header. It is a compact model of the restraint we want.

### Tier A: strongest inspiration for a shopping discovery platform

#### A1. Vardharma Law — https://vardharmalaw.com/
| Field | Observation |
|---|---|
| Category | Boutique Delhi corporate/disputes firm, rebranded (OBSERVED) |
| Design direction | "Print journal": warm linen and espresso, classical serifs, hairlines (OBSERVED) |
| Homepage structure | Dark photo hero → philosophy statement → 3×2 practice grid with hairline dividers → "The Mark" brand story (dark) → cross-border split → "In Focus" spotlight cards → awards → closing CTA "Tell us what you're up against" and footer (OBSERVED) |
| Navigation | Minimal single row, monogram wordmark, hover mega-dropdowns for practices, small bronze button (OBSERVED) |
| Typography | Libre Caslon Text (editorial serif), Marcellus (display and numerals), DM Sans (UI, labels, filters) (OBSERVED) |
| Colour | Linen `#F8F3ED` and `#F1EBE1`, espresso `#14110D` and `#1C1814`, bronze `#B08D4F`, hairline `#D9CCBA` (OBSERVED) |
| Imagery | Muted architectural photography, used sparingly (OBSERVED) |
| Content organisation | `/insights/` has **filter pills with live counts** ("All 30", "Corporate & Transactions 5"…) above **uncrowded list rows: date · title · author · ↗** (OBSERVED) |
| Article page | Breadcrumb, date, H1, lead deck, partner byline, wide-margin single column, closing CTA (OBSERVED) |
| CTA | Low-key bronze button and one strong closing CTA band (OBSERVED) |
| Mobile | Practice cards and pills stack cleanly, full-screen drawer, no widget clutter (OBSERVED) |
| Strongest decision | 1px warm hairlines instead of shadows, plus counted filter pills. Dense listings feel calm (INFERRED) |
| Lesson for us | **Our "Recently added" list rows and category filter pills should copy this pattern**: counts build trust in how much is on offer, and rows scan faster than cards (RECOMMENDED) |

#### A2. Luthra and Luthra — https://luthra.com/
| Field | Observation |
|---|---|
| Category | Tier-1 Indian law firm. Its migration carried **905 updates, 202 newsletters and 149 articles, and 1,138 legacy URLs were redirected** (OBSERVED, case study) |
| Design direction | Heritage luxury: deep forest green, brass and parchment (OBSERVED) |
| Homepage structure | 900px full-bleed architectural hero carousel → scrolling strip of directory badges → overview split → **numbered 01–06 practice accordion** (green) → partner carousel → testimonials (green) → **"Spotlight" bento: 1 large + 4 small** (cream) → photo/contact-form split → green footer (OBSERVED) |
| Navigation | Transparent overlay header, 7 items, Expertise dropdown, outlined "GET IN TOUCH". **No search** despite 1,200+ archive items (OBSERVED) |
| Typography | Playfair Display (display), Source Serif 4 (body), tracked uppercase micro-labels (OBSERVED) |
| Colour | Greens `#011C15` and `#022A20`, brass `#D6B054`, creams `#FAF7EF` and `#F3ECDB`, text `#1B1A13` and `#6F695B` (OBSERVED) |
| Section transitions | **Strict alternation between green and cream bands** (OBSERVED) |
| Newsletter covers | Uniform 4×2 grid of covers with thin gold frames and green title bands (OBSERVED, case-study screenshot) |
| Inner pages | `/insights/` is a single-column stacked list with numbered pagination (1, 2 … 13). Articles use a focused reading width (OBSERVED) |
| Mobile | Logo plus hamburger, full-screen drawer, clean stacking (OBSERVED) |
| Weaknesses | Two compliance gates on entry, no site search, empty `h1` on article pages (OBSERVED) |
| Lesson for us | The **1+4 bento** suits our buying-guides band. **Uniform "cover" frames** suit collections. Band alternation paces a long homepage. Its biggest gap, search, tells us search must be first-class for us (RECOMMENDED) |

#### A3. Zenith School of Foreign Languages — https://zenithschoolofforeignlanguages.com/
| Field | Observation |
|---|---|
| Category | Indian language school, Astro build (OBSERVED) |
| Homepage | Split hero: headline and two CTAs on the left, a **"Now enrolling · 1/10" product-style card** on the right (struck-through price ₹30,500 → ₹29,000, "₹1,500 OFF · code FRENCHCOMBO1500", **countdown "Filling fast · Starts in 4d 1h"**) → Google reviews → courses → faculty, success, blog and quote carousels → KPI strip → closing CTA → navy footer. Plus a timed **popup modal** (OBSERVED) |
| Navigation | Sticky white bar, Courses dropdown, phone pill, Log In / Sign Up (OBSERVED) |
| Typography and colour | Serotiva (display) and Manrope. Indigo `#1E265A`, burnt-orange CTA (est. `#C94A1A`–`#E85A2A`), blush `#FFF7F4` (est.) (OBSERVED) |
| Listing page | `/courses`: dropdown filters plus pill toggles ("All types / Live Online / Self-Paced"), three-column cards with pricing, inclusions and two CTAs. **Thumbnail heights were inconsistent** (OBSERVED) |
| Guide page | `/blog/german-language-course-fees-india`: category badge, date, H1, italic summary, **"On this page" table of contents**, comparison tables, **sticky right "Talk to an advisor" card** (OBSERVED) |
| Mobile | Sticky 3-button bottom bar (Call / WhatsApp / Counsellor) (OBSERVED) |
| Weaknesses | Too many overlays (modal, WhatsApp, Tawk chat, sticky bar), five carousels on one homepage, KPI counters showing "0" before they animate, **countdown urgency** (OBSERVED) |
| Lesson for us | Directly transferable: **price anatomy** (current price, struck-through MRP, exact saving), the **combined filter bar** (dropdown plus pill toggles), and the **price-guide article with table of contents and sticky rail**. **Explicitly rejected:** countdowns, popups and carousel overload (RECOMMENDED) |

#### A4. Pulpcraft — https://pulp-craft.com/
| Field | Observation |
|---|---|
| Category | Bagasse tableware maker and exporter (OBSERVED) |
| Homepage | 13 sections, about 9,200px tall: aerial factory hero with stats → intro → sustainability → why choose us → "Made in India" band → bestsellers → testimonials → certification grid with PDF links → blog → FAQ → dark-green pre-footer → rounded footer (OBSERVED) |
| Navigation | **Non-sticky** frosted mint pill bar inside the hero, plus a floating "Enquire" pill (OBSERVED) |
| Typography and colour | Montserrat and Poppins. Forest green (est. `#143D2B`), cream and sand (est. `#FAF6EE` / `#EFECE3`) (OBSERVED) |
| Guide page | `/disposable-plate-sizes-guide/`: **table of contents, size comparison tables, multiple H2 sections, inline FAQs, a mid-article CTA and recommended reads** (OBSERVED) |
| Catalogue | `/products/`: 18+ SKUs, each card with "View Product" and "Inquiry". **No filters** (OBSERVED) |
| Case-study metrics | Monthly enquiries rose from 6 to 33 and top-10 keywords from 33 to 320 in a year (OBSERVED, case study) |
| Weaknesses | Non-sticky header on a very long page, bestseller images that would not render, no filters (OBSERVED) |
| Lesson for us | **The best buying-guide template among the references.** We should adopt its structure: table of contents → comparison table → sections → FAQs → related reads (RECOMMENDED) |

#### A5. Ocean Global — https://oceangeosynthetics.com/
| Field | Observation |
|---|---|
| Category | Geosynthetics maker. The case study claims 443 enquiries in a month and 2,159 top-10 keywords (OBSERVED, case study) |
| Homepage journey | Authority hero with a dark translucent card → about split → 8 sector photo cards with blue title caps → 27-slide product carousel → latest updates (3 columns) → contact card over photo → navy footer (OBSERVED) |
| Navigation | Two tiers. The utility bar hides on scroll, the main bar stays (116px), search opens a full-screen modal, and the phone CTA is unlabelled (OBSERVED) |
| Typography and colour | Montserrat and Roboto. Blue `#305DAB`, navy `#182E55`, action orange `#F1510E`, alternating greys `#FFFFFF`/`#F3F3F4` (OBSERVED) |
| Article page | **"Project snapshot" 2-column spec table at the top**, H2 sections, FAQs, and a **sticky "Request a callback" rail** (OBSERVED) |
| Before/after | The old site was a crowded IndiaMART-style mix of badges, tabs and cyan blocks. The new one has calm alternating bands (OBSERVED, case-study collage) |
| Weaknesses | Permanent 50/50 WhatsApp/Phone bar **even on desktop**, no product filters, some low-res thumbnails (OBSERVED) |
| Lesson for us | A **"Deal snapshot" table at the top of every product page**, a sticky right-rail action, and disciplined alternation between white and grey bands. The before/after is a direct warning against "Indian marketplace clutter" (RECOMMENDED) |

#### A6. Eqantech — https://eqantech.com/
| Field | Observation |
|---|---|
| Category | Managed IT, Jordan. 13 pages, 9 rounds of feedback (OBSERVED, case study) |
| Design direction | Token-driven, **no stock photography**, geometric SVG line graphics (OBSERVED) |
| Homepage | Dark teal gradient hero with a 4-pillar strip → **Reactive vs Managed comparison** → challenges → **4 stat cards, each with a "Show the source for this figure" disclosure ("Verified September 2026")** → outcomes → numbered framework (01–04) → 6 services → 6 industries → why us → FAQ → CTA (OBSERVED) |
| Typography | Satoshi, plus **mono numerals for indexes and eyebrows** (OBSERVED) |
| Colour tokens | `#007266` primary, `#25E0BB` accent, `#08211E` ink-deep, `#F3F5F7` background, `#5B6770` muted (OBSERVED) |
| Copy rule | About 2/3 business outcome and 1/3 technical detail (OBSERVED, case study) |
| Weaknesses | Long (11 sections), repeats concepts, can feel sterile (OBSERVED and INFERRED) |
| Lesson for us | **"Verified / last checked" disclosures** become our core trust device: "Price checked 3 Dec, 9:40 am · source: Amazon.in". Also the **"X vs Y" comparison card** layout and the **outcome-first copy ratio** for product write-ups (RECOMMENDED) |

#### A7. SBM Packaging — https://sbmpackaging.com.au/
| Field | Observation |
|---|---|
| Homepage | 10 sections alternating charcoal `#0E1113` and paper `#F3F4F1`: hero → product ticker → problem → categories (6 image cards + 3 text-only) → animated SVG system diagram → custom solutions → industries → resources → technical enquiry form → footer (OBSERVED) |
| Navigation | Sticky 80px white header, 7 items with dropdowns, "Request a Quote". Mobile drawer has **accordions and a full-width CTA** (OBSERVED) |
| Typography | Hanken Grotesk for display, body and mono roles alike (OBSERVED) |
| Colour | Paper `#F3F4F1`/`#EDEFEA`, charcoal `#0E1113`, steel blue `#004A8A`, border `#141A202B` (OBSERVED) |
| Guide page | Long-form article plus a **sticky right-rail form** (OBSERVED) |
| Weaknesses | No search or filters across 32 SKUs, no breadcrumbs (OBSERVED) |
| Lesson for us | **Problem-first storytelling** ("Metal corrodes the moment it's packed") for guide intros. **Primary image cards plus secondary text-only cards** to show many categories without visual overload (RECOMMENDED) |

#### A8. CorpBuddy — https://corpbuddy.in/
| Field | Observation |
|---|---|
| Category | Indian compliance platform (OBSERVED) |
| Homepage | Ivory `#FEFAF5` centred serif hero → navy trust/metrics band → navy service directory (~85 pills) → workflow, gold testimonials, referral, blogs → navy pre-footer form (OBSERVED) |
| Navigation | Navy utility strip plus a **non-sticky** white bar. **Two-pane mega-menu: category tabs on the left, links on the right, embedded CTA** (OBSERVED) |
| Typography and colour | Source Serif 4 and Manrope. Navy (est. `#080D29`), ivory tones, gold gradient `#DB9632`→`#FFE39A` (OBSERVED) |
| Service page | Three pricing tiers with "27% off" / "Recommended" tags and checklists (OBSERVED) |
| Weaknesses | Floating right-edge dock **overlaps hero text at 390px**. Blog thumbnails blank. The case study claims "90+ PageSpeed" but its own screenshot shows **86** (OBSERVED) |
| Lesson for us | The **two-pane mega-menu** for our 7+ categories. Serif on ivory instantly reads as "curated, not coupon". Avoid gold gradients and floating docks (RECOMMENDED) |

### Tier B: useful specific lessons

#### B1. NYNJ Sound — https://nynjsound.com/
- **Build and speed (OBSERVED).** Static Astro site on Cloudflare, built in about 11 days, scoring **96 on mobile PageSpeed**.
- **Homepage sequence (OBSERVED).** Sticky dark bar with 6 links and a gold phone pill → photo hero → network logo strip → bio → services → showreel (16:9 cards with **hover scale 1.03**, native `<dialog>` modals) → why hire direct → credits → contact.
- **Type and colour (OBSERVED).** Urbanist on near-black `#0A0A0A`, warm cream (est. `#F7F5EF`), gold `#C8A24A`.
- **Mobile (OBSERVED).** A **sticky Call / Text / Email bottom bar**.
- **Portfolio cards (OBSERVED).** Dark location badge, gold date, title, and a two-part Project / Setup breakdown.
- **Weaknesses (OBSERVED).** One card missing its image, and a heavy dark overlay on the hero photo.
- **Lesson (RECOMMENDED).** Proof that our exact stack can feel premium and fast. The sticky bottom bar is justified on **product pages only**. The structured "spec card" anatomy carries over.

#### B2. Acuity Law — https://acuitylaw.co.in/
- **Hero (OBSERVED).** Serif headline on the left, a **"Deal Announcement" card carousel on the right of the hero**.
- **Practice areas (OBSERVED).** A 50/50 split of photo and green list.
- **Recent Updates (OBSERVED).** Overlapping white cards over photos.
- **Insights (OBSERVED).** Category and date filters, a 3-column grid, and 42 pages of pagination.
- **Articles (OBSERVED).** Two columns with a **sticky "Related" sidebar**.
- **Weaknesses (OBSERVED).**
  - A **translucent grey mega-menu with severe contrast failure**.
  - The H1 clips at 390px.
  - Floating cookie and language pills.
  - Generic "Matrix" stock images.
- **Lesson (RECOMMENDED).** "Editorial headline plus featured item card" in the hero works. Menus must be opaque. Stock imagery cheapens.

#### B3. King Stubb & Kasiva — https://ksandk.com/ (two case studies)
- **Information architecture (OBSERVED).** City pages, international desks, and articles with a table of contents and FAQ accordions.
- **Results (OBSERVED, case study).**
  - Clicks rose from about 3K to 35K a month.
  - Enquiries by source page: 43% Contact, **23% Articles**, 21% Practice.
  - The revamp claims an 80% performance gain and a 50% bounce reduction.
- **Visuals (OBSERVED).** Roboto only, navy `#03416E` and crimson `#B70609`. Utilitarian.
- **Mobile (OBSERVED).** WhatsApp and overlay blocks **cover hero copy** at 390px.
- **Lesson (RECOMMENDED).**
  - Editorial content converts.
  - Build guide templates with a table of contents and FAQs.
  - Keep mobile text areas free of floating UI.
  - A lean plugin and widget budget directly protects conversion.

### Tier C: limited relevance (summarised)

| Project | Key observation (OBSERVED) | Lesson / caution (INFERRED → RECOMMENDED) |
|---|---|---|
| Step Up For Students | Three header tiers, edge tabs (Donate, Chat) and an accessibility widget. Staggered 2×2 pastel cards each with "Quick facts" (3 bullets). Anchor tabs on `/scholarships/` | A **uniform 3-bullet "quick facts"** structure suits our product highlights. **Avoid** the chrome overload |
| AWWT | White header with 4 links and a green CTA. Clean 3-column rounded destination cards. Copy typos visible ("expereinces"). Itinerary pages with "Included on the tour" checklists | **Breathing room works.** A checklist module suits "What's in the box". Copy quality is part of premium |
| VSD & Associates | Blocking ICAI disclaimer, `www.vsda.in` SSL error. All case-study visuals are stationery mockups. Insights cards: 16:9 image, corner type icon, uppercase kicker (ARTICLE / ALERT) | The **content-type kicker** (GUIDE / DEAL / COMPARISON) is useful. Avoid yellow text on photos |

---

## 4. Cross-project design comparison

| Question | Winner(s) | Specific evidence (OBSERVED) | Runner-up / weakest |
|---|---|---|---|
| **Strongest visual identity** | Luthra, Vardharma | Green/cream/brass with Playfair + Source Serif. Linen/espresso/bronze with Caslon + Marcellus | Eqantech (token system). Weakest: KSK (Roboto only), VSD (stock plus yellow) |
| **Clearest navigation** | NYNJ Sound, Eqantech | 6 links + 1 CTA. 4 links + pill CTA, single row | SBM (accordion mobile drawer). Weakest: Step Up (3 tiers + edge tabs), Acuity (low-contrast dropdown) |
| **Most effective typography** | Vardharma | Classical serif for editorial, DM Sans for UI, filters and metadata. Clear division of roles | Luthra, CorpBuddy, K&S's own trailing-dot headlines |
| **Best content hierarchy** | Eqantech, SBM, Ocean Global | Numbered framework. Problem → system → products → industries → enquiry. Authority → sector → product → proof → lead | Weakest: Zenith (5 carousels compete) |
| **Most effective transitions** | Luthra, SBM, K&S | Strict alternation of dark and light bands as section transitions. K&S header hide/reveal with `cubic-bezier(.33,1,.68,1)` | No full **page transitions** were observed on any inspected site |
| **Best imagery** | NYNJ Sound, Luthra, Ocean Global | Authentic behind-the-scenes shots. Moody architecture. Real field installations | Eqantech: deliberate no-photo SVG system. Weakest: Acuity (Matrix stock), VSD (dated stock) |
| **Information without clutter** | Vardharma, AWWT, Eqantech | Hairline rows and counted pills. Generous white space. One idea per section | Weakest: Zenith, Step Up, CorpBuddy (~85 pills) |
| **Best mobile** | NYNJ Sound, SBM, Vardharma | Sticky 3-action bar. Accordion drawer with full-width CTA. Clean stacking | Weakest: KSK, CorpBuddy, Acuity (floating UI overlapping copy) |
| **Strongest conversion structure** | Zenith, Ocean Global, CorpBuddy | Product card in the hero plus sticky advisor rail. Snapshot table plus sticky callback rail. Pricing tiers | Must be adapted **without** countdowns or modals |

**Overall ranking for our use case (INFERRED):** Vardharma > Luthra > Zenith (patterns only) > Pulpcraft > Ocean Global > Eqantech > SBM > CorpBuddy > NYNJ > KSK > Acuity > others.

---

## 5. Extracted design principles

| # | Principle | What we observed | Why it works | Reference | How we adapt it (RECOMMENDED) |
|---|---|---|---|---|---|
| P1 | **Two neutrals, one accent** | Paper/dark alternation, with a single saturated colour reserved for actions | The accent becomes a reliable "click here" signal. Calm everywhere else | K&S `#F1510E`; Luthra brass; SBM steel blue | Paper and ink neutrals, **indigo only for CTAs, links and focus** |
| P2 | **Hairlines over shadows** | 1px warm borders, near-zero shadows | Dense content feels organised, not boxy | Vardharma `#D9CCBA`; SBM `#141A202B`; K&S cards | 1px `#E4DED3` borders. Shadows only on overlays |
| P3 | **Serif voice + sans function** | Serif headlines, sans UI and data | Serif reads as "edited". Sans reads as "precise" | Vardharma, Luthra, CorpBuddy | Newsreader for headlines, Inter for UI, prices and labels |
| P4 | **Band-paced long pages** | Each section has its own background band | Gives the reader a sense of position and rhythm without dividers | Luthra, SBM, Ocean | Paper → sand → paper → **one** dark band, per homepage |
| P5 | **Counted filters + list rows** | "All 30 · Corporate 5"; date · title · ↗ rows | Shows how much is on offer at a glance. Rows are faster to scan than cards | Vardharma | Category pills with deal counts. "Recently added" as rows |
| P6 | **Proof devices** | "Show the source", spec snapshot tables | Trust is earned visibly | Eqantech, Ocean | "Last checked" timestamps, source store, "Deal snapshot" table |
| P7 | **Long-form + sticky action rail** | Article on the left, sticky form/advisor on the right | Conversion stays available without interrupting reading | Zenith, SBM, Ocean, Acuity | Guides: sticky table of contents plus "Our top pick" mini-card on desktop |
| P8 | **TOC + FAQ guide anatomy** | "On this page", tables, FAQs, related reads | Skimmable, search-friendly, eligible for rich results | Pulpcraft, KSK, Zenith | Standard guide template (see 8E) |
| P9 | **Featured item inside the hero** | Deal/batch card beside the headline | Shows activity on arrival | Acuity, Zenith | "Editor's pick of the day" card in the hero, **no countdown** |
| P10 | **Smart header** | Hides on scroll down, returns on scroll up, shrinks | Frees reading space, nav always one flick away | K&S | Same behaviour. Opaque surface, not glass |
| P11 | **Performance as design** | Astro/static builds in the 90s on PageSpeed | Mobile Indian traffic is on mid-range Android and patchy 4G | NYNJ, Luthra, Vardharma, Zenith | SSG, ≤2 font files, AVIF/WebP, near-zero JS |
| P12 | **Restraint in floating UI** | Widgets overlapping copy on mobile | Trust and readability collapse | KSK, CorpBuddy, Acuity (negative) | **No floating widgets.** One justified sticky bar on product pages |
| P13 | **Primary + secondary card tiers** | Image cards plus text-only cards | Breadth without visual overload | SBM | Top 6 categories as image tiles, the rest as a text index |
| P14 | **Before/after "vs" framing** | Reactive vs Managed | Makes differences instantly legible | Eqantech | Comparison pages and "MRP vs today's price" rows |

---

## 6. Proposed visual identity — "The Daily Edition"

### 6.1 Visual mood (RECOMMENDED)
**Editorial + premium + approachable + minimal**, with a **lifestyle** layer through photography.
- **Editorial**: the core differentiator from coupon sites, and it makes guides feel authoritative.
- **Premium**: through restraint (type, spacing, hairlines), not luxury signals like gold or black glass.
- **Approachable**: Indian mass-market shoppers need warmth and plain language. A cold "luxury" feel would hurt conversion on ₹499 deals.
- **Not** "technology-driven": no neon, glass or gradients. Technology shows up as speed and accuracy, not decoration.

### 6.2 Colour system (RECOMMENDED)

| Token | HEX | Use for | Never use for |
|---|---|---|---|
| `--paper` (primary background) | `#FAF8F4` | Page canvas everywhere | Cards (no contrast against canvas) |
| `--sand` (secondary background) | `#F1EDE5` | Alternate bands, ad slot fill, filter bar, table header rows | Large text blocks on mobile (slightly lowers contrast) |
| `--card` | `#FFFFFF` | Product cards, product image wells, form fields | Page background (pure white looks clinical) |
| `--ink` (main text) | `#1C1B18` | Headlines, body text, the one dark band, icons | Large fills other than the single dark band |
| `--ink-2` (secondary text) | `#5F5A50` | Metadata, store names, captions, struck-through MRP | Prices, CTAs |
| `--rule` (border) | `#E4DED3` | Card borders, dividers, table lines | Text |
| `--indigo` (primary accent and CTA) | `#2E3A87` (hover `#232D6B`, tint `#E8EAF6`) | Primary CTA buttons, links, active nav, focus rings, selected filters | Decorative fills, headline colour, badges |
| `--marigold` (highlight) | `#F2B33D` | "Editor's pick" tag fill (with ink text), the hero dateline underline, the active tab bar | **Text colour** (fails contrast), buttons |
| `--deal` (discount) | `#C2410C` | The **"−32%" text** next to prices, "Price drop" labels | Big stickers, backgrounds, buttons, headlines |
| `--ok` (availability/success) | `#1E7A4F` | "In stock when checked", "Price verified", form success | Decoration. Also never fake availability |
| `--muted-state` | `#8A857B` | "Deal ended" / "Price changed" states | Active content |

Approximate contrast on `--paper` (INFERRED): ink ~16:1, ink-2 ~6.5:1, indigo ~10:1, deal ~5.4:1, ok ~5:1, all above WCAG AA for text. **No gradients anywhere.** The only dark band uses `--ink`.

### 6.3 Typography (RECOMMENDED)

| Role | Font | Size (desktop → mobile) | Weight / style |
|---|---|---|---|
| Editorial display (hero, guide H1) | **Newsreader** (variable, optical sizes) | `clamp(2.25rem, 1.4rem + 3.6vw, 4rem)` | 600, line-height 1.05, tracking −0.015em |
| Section headings (H2) | Newsreader | `clamp(1.6rem, 1.2rem + 1.6vw, 2.4rem)` | 600. **Ends with an indigo full stop** (a nod to K&S, not a copy) |
| Card / sub-headings (H3) | Inter | 1.125–1.25rem | 650 |
| Product names | Inter | 0.95rem (cards) / 1.75rem Newsreader (product page H1) | 600, 2-line clamp in cards |
| Body (guides) | Inter | 1.0625rem, line-height 1.7, measure ≤ 68ch | 400 |
| Editor's note line / pull quotes | Newsreader italic | 0.95–1.25rem | 400 italic |
| Prices | Inter, **tabular figures** | 1.25rem (card) / 2rem (product page) | 700 |
| Navigation | Inter | 0.9375rem | 500, sentence case |
| Labels / kickers | Inter | 0.72rem, uppercase, tracking 0.09em | 600 |

**Why this pairing.** Newsreader brings the newspaper voice and has optical sizes, so it stays crisp at both 64px and 20px. Inter is highly legible on low-DPI Android screens and has tabular numerals for price alignment.

**Loading plan.** Self-host two variable WOFF2 files, Latin subset, `font-display: swap`, and preload only the display weight. Implementation must **check that the ₹ (U+20B9) glyph renders in Inter**. If either font lacks it, prices fall back to a system font that has it.

### 6.4 Layout system (RECOMMENDED)

| Item | Spec |
|---|---|
| Max content width | 1240px container (plus 32px side padding). Reading width 680px |
| Desktop grid (≥1100px) | 12 columns, 24px gutter |
| Tablet grid (700–1099px) | 8 columns, 20px gutter, 28px side padding |
| Mobile (<700px) | 4 columns, 12px gutter, 16px side padding |
| Section spacing | 96px desktop / 72px tablet / 56px mobile (top and bottom) |
| Card spacing | 24px / 20px / 12px gaps |
| Border radius | Cards 6px. Buttons 6px. Image wells 4px. Filter pills 999px. **Nothing rounder** |
| Image ratios | Product **1:1** (white well). Guide/editorial covers **3:2**. Hero feature **4:5** (product) or **3:2** (lifestyle). Store/category tiles **4:3** |
| Navigation | Desktop header 64px, condenses to 56px after scrolling. Mobile 56px. Mega-menu max height 420px |

### 6.5 Component styling (RECOMMENDED)
- **Buttons.**
  - *Primary*: indigo fill, white text, 44px tall (40px compact), 6px radius, label plus "↗" when it leaves the site.
  - *Secondary*: 1px ink outline on transparent.
  - *Text link*: indigo with a 1px underline offset by 3px.
  - No pill-shaped primary buttons and no gradients.
- **Navigation links.** Ink at 500 weight. Hover adds an indigo underline. The active item gets a **2px marigold bar** under it.
- **Product card.** See §9.
- **Category cards.** 4:3 lifestyle photo with the label **below** the image (no text over photos), count line "142 deals · 18 guides". The rest of the categories go in a text index.
- **Editorial cards.** 3:2 cover → kicker (GUIDE / COMPARISON) → Newsreader title → one-line deck → "By [Name] · 8 min read · Updated 2 Dec".
- **Search field.** 44px tall, white, 1px rule border, magnifier on the left, placeholder "Search deals, products, guides". Focus gives a 2px indigo ring. On desktop it sits inline in the header and is ~320px wide.
- **Price labels.** `₹2,499` in ink, struck-through `₹3,999` in ink-2, `−38%` in deal colour as **plain text, not a badge**.
- **Badges.** Only three kinds:
  - "Editor's pick" (marigold fill, ink text);
  - "Price drop" (deal-coloured text with a 1px outline);
  - "Sponsored" (sand fill, ink-2 text).
  - **Never more than one badge per card.**
- **Breadcrumbs.** Inter 0.8rem in ink-2, "›" separators, current page in ink, sitting above the H1. On mobile only the parent link shows ("‹ Headphones").
- **Filters.** Sand bar with counted pills ("All 142 · Under ₹1,000 38 · Amazon 61") plus "Sort: Newest / Biggest drop / Price". On mobile they open in a bottom sheet.
- **Pagination.** "‹ Previous · 1 2 3 … 12 · Next ›", Inter, with the current page in an ink square. Static URLs `/page/2/`.
- **Footer.** The only `--ink` area besides the homepage dark band. Four columns (Categories, Stores, Guides, Company and legal), an affiliate disclosure line, last-updated date, copyright.

### 6.6 Motion and interaction (RECOMMENDED)
- **Hover (pointer devices only).**
  - Card border goes from rule to ink.
  - Product image scales to 1.03 over 200ms, as on NYNJ.
  - **No card lift.** Keeps grids calm.
- **Buttons.** Background darkens on hover, `scale(.98)` on press, visible focus ring.
- **Header.** Hides on scroll down and reveals on scroll up (K&S pattern), 300ms ease-out.
- **Scroll reveals.** **None** on content. At most a 150ms fade on section headings. Content must never sit invisible waiting for JS (Zenith's counters showing "0" is the anti-pattern).
- **Image loading.** Fixed aspect-ratio wells with a sand placeholder, so there is zero layout shift. `loading="lazy"` below the fold.
- **Page transitions.** Optional native View Transitions (cross-fade) only if they cost nothing. Not required.
- **`prefers-reduced-motion`** turns everything off.

---

## 7. Homepage structure and wireframe

**Structure decision (RECOMMENDED).** The homepage keeps **9 content blocks**.
- **Removed or merged:** "Trending products" (we will not have honest trend data at launch), "Popular brands" (merged into categories and stores), and the separate "Featured deal" section (merged into the hero).
- **Added:** "How we pick", a trust section.

### Section-by-section

| # | Section | Purpose | Content | Desktop | Mobile | Background / type | Interaction / CTA | Leads into |
|---|---|---|---|---|---|---|---|---|
| 0 | **Header** | Orientation, search | Wordmark · Deals · Categories ▾ · Guides · Compare · Stores · Search | 64px, single row, search inline on the right | 56px: wordmark, search icon, menu icon | Paper with a rule bottom border | Two-pane opaque mega-menu for Categories. Smart hide | Hero |
| 1 | **Front page (hero + editor's pick)** | Set the editorial tone and show today's best find | Dateline "Thursday, 3 December · Updated 9:40 am", H1 (e.g. "Worth buying today."), 2-line deck, small disclosure link. **Right:** Editor's Pick feature card (4:5 image, store, name, editor's reason, price, CTA) | 7/5 column split | Headline first, then a full-width feature card | Paper, Newsreader display, marigold underline under the dateline | CTA "View at Amazon ↗" on the card. Secondary text link "See all of today's deals" | Deals |
| 2 | **Today's verified deals** | The core revenue grid | Counted category pills plus **8 product cards** | 4×2 grid | **2-column** grid, 6 cards | Paper. H2 "Today's deals." | Pills filter the set client-side. "All 142 deals →" | Ad slot A, then categories |
| — | *Ad slot A* | Revenue | Labelled "Advertisement" | Full width, reserved 250px tall | Reserved 280px | Sand | **Disabled until approval** | — |
| 3 | **Shop by category** | Discovery and SEO hub links | 6 image tiles plus a text index of the rest with counts | 3×2 tiles, index to the right (2 columns) | 2×3 tiles, index as an accordion list | **Sand band** | Each tile links to a category page | Budget |
| 4 | **Shop by budget** | High-intent Indian queries ("under ₹1,000") | 5 large typographic chips: Under ₹500 / ₹1,000 / ₹2,500 / ₹5,000 / ₹10,000 | One row of 5 | Horizontal scroll row with snap | Sand (continues band 3, separated by a rule) | Chips link to budget pages | Guides |
| 5 | **Buying guides (dark band)** | Authority, plus the bridge from deals to guides | 1 large guide + 3 list-style guides (bento, like Luthra) | 7/5 split: large cover on the left, 3 stacked rows on the right | Large card, then 3 rows | **Ink `#1C1B18`**, paper-coloured text, Newsreader | "All guides →" | Comparisons |
| 6 | **Head-to-head comparisons** | Decision support | 3 "A vs B" cards: two product cutouts, "vs", title, one-line verdict | 3 columns | Swipeable stack (1.15 cards visible) | Paper | "Read the verdict →" | Recent |
| 7 | **Recently added** | Freshness and crawl depth | 8 **list rows**: time · product · store · price · −% · ↗ (like Vardharma) | 2 columns of rows | Single column | Paper with hairline rows | Row links to the product page | Stores |
| 8 | **Stores** | Store discovery | Text links with counts: "Amazon 61 · Flipkart 44 · Croma 12 · Myntra 18 …" | One row, wraps | Wrapped chips | Paper | Links to store pages | Trust |
| 9 | **How we pick deals** | Trust (Eqantech-style) | 3 numbered points: "We check every price (timestamp shown) · We only list real reductions vs recent prices · Retailers can't pay for picks" + link to methodology | 3 columns, mono-style numerals 01–03 | Stacked | Sand | "How we work →" | Newsletter |
| 10 | **The Morning Edition** *(optional)* | Retention | One line + email field + button | Inline, centred, max 560px | Stacked | Paper | Plain submit, **no popup ever** | Footer |
| — | *Ad slot B* | Revenue | "Advertisement" | Reserved | Reserved | Sand | Disabled until approval | — |
| 11 | **Footer** | Navigation, legal | 4 link columns, disclosure, legal links | 4 columns | Accordions | Ink | — | — |

### Homepage wireframe (desktop)

```
HEADER (64px, paper, hairline bottom)
───────────────────────────────────────────────────────────────────────
[Wordmark]   Deals  Categories▾  Guides  Compare  Stores    [⌕ Search deals, products, guides]

FRONT PAGE (paper)
───────────────────────────────────────────────────────────────────────
THURSDAY, 3 DECEMBER · UPDATED 9:40 AM            ┌─ EDITOR'S PICK ───────────┐
‾‾‾‾‾‾‾‾‾‾‾‾‾‾ (marigold rule)                     │  [ 4:5 product image,     │
Worth buying today.                                │    white well ]           │
(Newsreader 64px)                                  │  AMAZON · checked 40m ago │
Hand-checked deals, honest guides and              │  Sony WH-1000XM5          │
side-by-side comparisons for Indian shoppers.      │  "Best ANC under ₹30k…"   │
See all of today's deals →                         │  ₹26,990  ₹34,990  −23%   │
We may earn a commission · How we work             │  [ View at Amazon ↗ ]     │
                                                   └───────────────────────────┘

TODAY'S DEALS.  (paper)
───────────────────────────────────────────────────────────────────────
( All 142 )( Electronics 48 )( Home 31 )( Fashion 22 )( Beauty 14 ) …   All deals →
┌card┐ ┌card┐ ┌card┐ ┌card┐
┌card┐ ┌card┐ ┌card┐ ┌card┐

[ ADVERTISEMENT — reserved slot, sand, disabled until approval ]

SHOP BY CATEGORY.  (sand band)
───────────────────────────────────────────────────────────────────────
┌Electronics┐ ┌Home & Kitchen┐ ┌Fashion┐     More categories
│  4:3      │ │   4:3        │ │  4:3  │     Gaming ........ 12
└142 deals ─┘ └ 88 deals ────┘ └ 61 ──┘     Accessories ... 34
┌Beauty─────┐ ┌Appliances────┐ ┌Gaming─┐     Books ......... 9
└───────────┘ └──────────────┘ └───────┘     Sports ........ 15
SHOP BY BUDGET
[ Under ₹500 ] [ Under ₹1,000 ] [ Under ₹2,500 ] [ Under ₹5,000 ] [ Under ₹10,000 ]

BUYING GUIDES.  (ink band, paper text)
───────────────────────────────────────────────────────────────────────
┌──────── 3:2 cover ────────┐   GUIDE · Best washing machines under ₹25,000
│                           │   ─────────────────────────────────────
│                           │   GUIDE · Best budget phones (Dec 2026)
└───────────────────────────┘   ─────────────────────────────────────
GUIDE                           GUIDE · How to choose an air fryer
Best TWS earbuds under ₹3,000   All guides →
By A. Writer · 9 min · Updated 2 Dec

HEAD TO HEAD.  (paper)
───────────────────────────────────────────────────────────────────────
┌ [img] vs [img] ┐ ┌ [img] vs [img] ┐ ┌ [img] vs [img] ┐
│ Pixel 9a vs    │ │ Philips vs     │ │ boAt vs Noise  │
│ Galaxy A56     │ │ Havells…       │ │ …              │
│ Verdict: …  →  │ │ Verdict: …  →  │ │ Verdict: …  →  │

RECENTLY ADDED.  (paper, hairline rows)
───────────────────────────────────────────────────────────────────────
09:12  Prestige Iris mixer grinder · Amazon · ₹2,899 −42%  ↗ | 08:50 …
08:31  …                                                     | …

STORES   Amazon 61 · Flipkart 44 · Myntra 18 · Croma 12 · Tata CLiQ 9 · Ajio 7

HOW WE PICK DEALS.  (sand)
───────────────────────────────────────────────────────────────────────
01 Every price is checked   02 Only real reductions   03 Picks aren't for sale
How we work →

THE MORNING EDITION (optional)   [ email          ] [ Subscribe ]

[ ADVERTISEMENT — reserved, disabled ]

FOOTER (ink)
───────────────────────────────────────────────────────────────────────
Categories | Stores | Guides & comparisons | Company & legal
Affiliate disclosure line · © 2026 · Prices last refreshed: 3 Dec, 9:40 am
```

> [!NOTE]
> Product names, prices and store counts in the wireframe are **illustrative placeholders only**, not real deals.

---

## 8. Page-by-page design system (RECOMMENDED)

**Shared templates (5):** `Front` (homepage), `Listing` (category, store, budget, all deals, search), `Product`, `Article` (guides and comparisons), `Static` (about, contact, legal). Five templates keep the build lean and consistent.

### A. Homepage
See §7.

### B. Category pages (`/electronics/`, `/electronics/headphones/`)

```
Breadcrumb: Home › Electronics
H1 "Electronics deals." + 2–3 sentence editor intro (what's worth buying now and why)
Updated 3 Dec · 142 active deals
[ Featured collection strip: 3 editorial cards: "Best of" guides for this category ]
Sub-category pills with counts: Headphones 22 · Phones 18 · Laptops 9 …
FILTER BAR (sand): Store ▾ · Budget ▾ · Discount ▾ · Sort ▾ · (n results)
GRID: 4 / 3 / 2 columns · 24 cards per page
[Ad slot after row 3, disabled]
Pagination
"About buying electronics": 150–300 words of evergreen advice + related guides list
```

- **Filters on a static site.** Sub-categories are **real static pages**, which is good for SEO. Store, budget, discount and sort filter the loaded page client-side with a small JS module.
- **URLs.** Filtered views are not indexable URLs, to avoid duplicate thin pages.

### C. Store pages (`/stores/amazon/`)
- **Header.** Store name as H1, a **neutral text treatment** (no logo until we confirm usage rights), and a factual intro: what the store is good for and typical sale periods. That intro is **editorial, not a claim of partnership**.
- **"How buying from Amazon works" box.** Returns, delivery and payment notes we have verified, each with a last-reviewed date.
- **Body.** Category pills limited to this store, then a deal grid using the Listing template.
- **Guides.** Store-specific guides, e.g. "How to read an Amazon price drop".
- **Disclosure.** "We may earn a commission from links to this store." **Make no assumptions** about affiliate programmes or APIs. Copy stays generic until the actual programme terms are known.

### D. Product detail pages (`/p/sony-wh-1000xm5/`)

```
Breadcrumb · Affiliate disclosure line (above first link)
┌──────────── 1:1 image (white well) ──┐  STORE · Price checked 3 Dec, 9:40 am
│  + up to 4 thumbnails                 │  H1 Product name (Newsreader)
└───────────────────────────────────────┘  ₹26,990  ₹34,990  −23%  (vs listed MRP)
                                           In stock when checked (green, only if verified)
                                           [ View at Amazon ↗ ]  (primary)
                                           Also at: Flipkart ₹27,499 · Croma ₹28,990 (if tracked)
DEAL SNAPSHOT (table, Ocean Global-style): Current price · MRP · Saving · Store · Last checked · Deal status
OUR TAKE (Newsreader lead): 120–300 words, outcome-first (2/3 benefit, 1/3 spec)
HIGHLIGHTS: 3–5 bullet "quick facts" (Step Up pattern)
WHO SHOULD / SHOULDN'T BUY: two short columns
KEY SPECS: compact table
IN BUYING GUIDES: "Ranked #2 in Best ANC headphones under ₹30,000 →"
COMPARE: "Sony XM5 vs Bose QC Ultra →"
RELATED PRODUCTS: 4 standard cards
Mobile: sticky bottom bar [₹26,990 · View at Amazon ↗], shown after the main CTA scrolls out of view
```

**What makes these pages helpful rather than thin:**
- **Publishing threshold.** No product page without an editor's take, highlights and at least one link to a guide or comparison. Deals without that become **list-row entries only**, with no page of their own.
- **Expired deals.** The page stays (it is a *product* page, not a *deal* page) and shows "This deal ended on 4 Dec · Current price ₹31,490" plus alternatives.
- **Honest numbers only.** Show price history only if we actually record it. No ratings unless we have our own tested verdict.

### E. Buying guides (`/guides/best-tws-earbuds-under-3000/`)

```
Breadcrumb · kicker GUIDE
H1 (Newsreader display) · deck (italic)
By [Author] · Reviewed by [Editor] · Updated 2 Dec 2026 · 9 min read · How we test →
Affiliate disclosure line
QUICK PICKS box: 3 rows "Best overall / Best value / Best for calls" → inline mini-cards
──────────────── 680px column ─────────┬── sticky rail (desktop) ──
Intro (problem-first, like SBM)         │ On this page (TOC)
H2 sections                             │ Our top pick (compact card)
  Inline recommendation block           │ [Ad slot, below TOC, disabled]
  (horizontal card: image | why | pros/cons | price | CTA)
COMPARISON TABLE (sticky first column on mobile)
How we chose · FAQs (accordion)
Related guides (3 editorial cards) · Related comparisons
[End-of-article ad slot, disabled]
```

On mobile the table of contents becomes a collapsible "On this page" panel under the deck.

### F. Comparison pages (`/compare/pixel-9a-vs-galaxy-a56/`)
1. **Intro.** Two product cutouts with a big "vs" (Eqantech framing), a one-sentence **verdict up front** and a disclosure line.
2. **At a glance.** A two-column table: price (with checked time), key specs and **winner marks per row** (✓ in green, no colour-only signals).
3. **Important differences.** Three to five short H3 sections.
4. **Best for.** Two cards, "Choose A if… / Choose B if…", each with a CTA.
5. **Detailed verdict.** Prose.
6. **Close.** FAQs, related comparisons and guides.

### G. Search results (`/search/?q=`)
- **Static search** using a prebuilt index (e.g. Pagefind; no backend). The tool is to be confirmed in Session 2.
- **Layout.** Search field repeated large at the top, result count, then tabs **All · Deals · Guides · Comparisons**.
- **Results.** Deals as compact rows with thumbnails. Guides as editorial rows.
- **Filters.** Store and budget pills.
- **Empty state.** "No results for 'xyz'", spelling hint, 6 category links and "Popular guides". Never an empty page.

### H. About and Contact
- **About.** Single column at 680px:
  - mission;
  - **how we make money** (affiliate links and ads, said plainly);
  - how we pick deals;
  - editorial team with real names and photos only if real;
  - corrections policy.
- **Contact.** Email address, a simple form (name, email, topic, message), expected response time, and a link for business enquiries. No fake addresses or phone numbers.

### I. Legal pages
Privacy policy, terms, affiliate disclosure, disclaimer and contact information share one `Static` template:
- breadcrumb, H1, "Last updated" date;
- an in-page table of contents for long documents;
- 680px column, numbered H2s, Inter body text.

Legal texts must be written and reviewed separately. This blueprint defines only their layout.

---

## 9. Product card system (RECOMMENDED)

### Standard deal card (anatomy)
```
┌─────────────────────────────┐  1px #E4DED3, 6px radius, white
│ [ 1:1 image well, #FFFFFF,   │  object-fit: contain; 10% inner padding;
│   product centred ]          │  centred; sand placeholder while loading
│ (max ONE badge, top-left)    │
├─────────────────────────────┤  16px padding
│ AMAZON · checked 2h ago      │  0.72rem uppercase label, ink-2
│ Prestige Iris 750W Mixer     │  Inter 600 0.95rem, 2-line clamp (fixed height)
│ Grinder, 3 Jars              │
│ "Quietest in its price band" │  Newsreader italic, 1 line (reserved even if empty)
│ ₹2,899  ₹4,995  −42%         │  ₹ Inter 700 1.25rem tabular · MRP strike ink-2 · −% deal colour
│ [ View at Amazon ↗ ]         │  full-width, 40px, indigo
└─────────────────────────────┘
```

- **Links.**
  - Image and title go to our **internal product page**.
  - The CTA goes to the retailer: `rel="sponsored nofollow noopener"` and opens in a new tab.
  - The CTA always **names the store**: "View at Flipkart ↗". Never "Buy now" or "Get deal".
- **Hover.** Border goes from rule to ink, image scales to 1.03, button darkens.
- **Mobile tap.**
  - No hover states.
  - Tap targets are 44px or more.
  - The whole upper card is one link, the CTA a separate link, with 8px between them to prevent mis-taps.
- **Equal heights.** Clamped title, reserved note line and a fixed image ratio mean **grid rows align perfectly**.
- **Honest states.**
  - "Price changed since we checked" shows the timestamp in ink-2.
  - "Deal ended" desaturates the image and swaps the CTA for a secondary "See current price ↗".
- **Discount source.** "−%" is shown **only** when the MRP/list price comes from the retailer page at check time. Otherwise it is omitted.

### Variations: four only
| Variant | Where | Difference |
|---|---|---|
| **Standard** | Grids everywhere | As above |
| **Feature** | Hero editor's pick, top of a category | Horizontal on desktop (4:5 image, then content), adds a 2–3 line editor's reason. "Editor's pick" badge |
| **Inline recommendation** | Inside guides | Horizontal, adds pros/cons (2+2), rank label ("Best value") |
| **Compact row** | Recently added, search, sidebar "top pick", related lists | 64px thumbnail · name · store · price · ↗ in one row |

Comparison pages use **tables**, not a fifth card. All four variants render from the **same JSON product record**.

**Banned on cards:** star ratings (unless we tested the product ourselves and label it "Our score"), review counts, "Only 2 left", countdown timers, "Hot 🔥", stacked stickers, invented "was" prices.

---

## 10. Responsive design (RECOMMENDED)

| Aspect | Desktop (≥1100px) | Tablet (700–1099px) | Mobile (<700px) |
|---|---|---|---|
| Container | 1240px | Fluid, 28px padding | Fluid, 16px padding |
| Header | 64px. Full nav plus inline search. Smart hide | 60px. Nav collapses to "Menu", search stays as a field | 56px. Wordmark, ⌕ icon, ☰. Search opens a **full-screen sheet** with recent and popular queries |
| Menu | Two-pane opaque mega-menu | Drawer | Full-screen drawer: categories accordion, guides, stores, legal at the bottom |
| Product grid | 4 columns | 3 columns | **2 columns** (compact padding 12px; note line hidden; CTA 40px) |
| Hero | 7/5 split | Stacked, feature card in 2 columns (image beside info) | Headline, then full-width feature card |
| Guides | 680px column + 300px sticky rail | Single column, table of contents at top | Single column, collapsible table of contents, tables scroll sideways with a sticky first column |
| Comparison table | Full | Full | Sticky header row with product names |
| Sticky elements | Header only | Header only | Header (smart hide) + **product page price/CTA bar only**. No floating chat or WhatsApp |
| Ads | Rail plus in-grid | In-grid | In-grid after row 3, one end-of-article slot. **Never sticky or anchor** |

Mobile is designed on its own terms:
- **Thumb reach.** The product CTA sits in the sticky bottom bar, and filters open in a bottom sheet.
- **Reading comfort.** Body text is 17px at line-height 1.7.
- **Data cost.** Images are under 60KB at 2 columns, delivered as AVIF/WebP with `srcset`.

---

## 11. Advertisement and affiliate experience (RECOMMENDED)

- **Status.** All AdSense slots are **designed but switched off** behind a config flag until approval. When off, the slots render nothing (no empty boxes).
- **Placement rules.**
  - **Listings:** at most 2 slots, after row 3 and before pagination.
  - **Guides:**
    - desktop: one slot in the rail below the table of contents, and one at the end of the article;
    - mobile: one after "How we chose", and one before related content;
    - **never between a recommendation and its CTA, never within 2 paragraphs of an affiliate button, never inside comparison tables.**
  - **Product pages:** one slot below "Related products" only.
  - **Homepage:** 2 slots (see §7).
- **Separation.**
  - Sand-filled container, labelled "Advertisement" in 0.7rem uppercase, 32px margin above and below.
  - Reserved fixed height, so there is no layout shift.
  - Ad styling must never mimic our product cards or buttons.
- **Affiliate disclosure.**
  - A one-line disclosure above the first affiliate link on every money page: "We may earn a commission when you buy through links on this page. It doesn't change our picks. How we work →".
  - The full disclosure page is linked in the footer.
  - The copy should be checked against applicable Indian advertising disclosure guidance (e.g. ASCI) during the legal pass. This is not legal advice.
- **Sponsored content.**
  - "Sponsored" badge in sand and ink-2, plus "Paid partnership with [Brand]" at the top of the article.
  - Sponsored items are never labelled "Editor's pick", and never mixed into "Today's deals" without the badge.
- **Forbidden:**
  - popups, interstitials and exit-intent overlays;
  - ads styled as "Download" or "View deal" buttons;
  - sticky or anchor ads on mobile;
  - auto-playing video ads near content.

---

## 12. SEO and content experience (RECOMMENDED)

**Content hierarchy (hub and spoke):**
```
Category hub ─┬─ Sub-category listing ─── Product pages
              ├─ Budget pages ("Headphones under ₹2,000")
              ├─ Buying guides ──────────── link to ranked product pages
              └─ Comparisons ────────────── link to both product pages + parent guide
Store hub ──── store-filtered listings + store how-to guides
```

- **Search intent mapping.**

  | Intent | Example query | Page type |
  |---|---|---|
  | Transactional | "boat earbuds offer" | Product / listing pages |
  | Commercial | "best earbuds under 2000" | Guide |
  | Comparative | "pixel 9a vs galaxy a56" | Comparison |
  | Navigational | "amazon headphone deals" | Store × category listing |

- **Internal linking.**
  - Every product page links up to at least one guide and one comparison.
  - Every guide links down to its ranked products and across to two related guides.
  - Breadcrumbs everywhere, with BreadcrumbList schema.
- **Structured data.**
  - `Article` for guides and comparisons, `ItemList` for listings and guide picks, `BreadcrumbList` sitewide.
  - `Product`/`Offer` only with **current, accurate** prices.
  - **No `AggregateRating`** unless we have real ratings.
- **Thin-content safeguards.**
  - Publishing threshold for product pages (§8D).
  - Filtered and sorted views are `noindex` or canonicalised.
  - Expired deals stay on product pages; no orphan deal URLs.
  - Budget pages only where we have ≥8 real items.
- **Editorial trust signals.**
  - Real author and reviewer names.
  - "Updated" dates that reflect real edits.
  - A methodology page and a corrections policy.
  - "Price checked" timestamps.
- **Natural user journey:**
  ```
  Homepage deal card  →  Product page (our take, snapshot)  →  "Ranked #2 in Best ANC under ₹30k" guide
        ↑                                                              ↓
  Comparison "XM5 vs QC Ultra"  ←────────  guide's comparison table links  ←──┘
        ↓
  Retailer (affiliate CTA), from whichever page the decision is made
  ```

---

## 13. Design risks and what to avoid

| Risk | Seen in references? | Better alternative (RECOMMENDED) |
|---|---|---|
| Generic coupon-site look | Ocean Global's "before" site (IndiaMART-style clutter) | Editorial front page, serif voice, one accent |
| Too many product cards | — | 8 on the homepage. Listings use 24 per page. List rows for freshness |
| Excessive discount badges | Zenith promo stacks | "−%" as plain text. Maximum 1 badge per card |
| Poor product images | Pulpcraft and Corpbuddy images that would not render, Ocean low-res thumbnails | White 1:1 wells, contain-fit, minimum source size, sand placeholder, image QA in the CLI |
| Inconsistent card heights | Zenith `/courses` | Fixed ratio, clamped title, reserved note line |
| Too many colours | Step Up (navy, crimson, cyan, 4 pastels) | 4 working colours + 3 semantic |
| Gradients | CorpBuddy gold gradient, Acuity grey gradient | Flat surfaces only |
| Glassmorphism without purpose | Pulpcraft frosted nav, Acuity translucent menu (contrast failure) | Opaque paper surfaces |
| Floating icons and widgets | KSK, CorpBuddy, Acuity, Zenith (overlapping copy) | None. One sticky bar on product pages, mobile only |
| Excessive animation | Zenith carousels, counters showing "0" | Hover polish only. Content never hidden behind JS |
| Cluttered navigation | Step Up 3-tier header | 5 items + search. Mega-menu only for categories |
| Intrusive ads | — | §11 rules, off until approval |
| Weak typography | KSK (Roboto only), VSD | Newsreader + Inter with a defined scale |
| Poor mobile layouts | Acuity H1 clipping at 390px | `clamp()` type, design mobile-first, test at 360px |
| Repetitive content | Eqantech conceptual repetition | Each homepage section has one distinct job |
| Thin affiliate pages | — | Publishing threshold, editor's take required |
| Fake urgency | Zenith "Filling fast · Starts in 4d 1h" | "Price checked X ago" honesty instead |
| Fake ratings | — | No stars unless we tested ourselves |
| Entry modals | Luthra, VSD, Vardharma compliance gates (justified for law firms, not for us) | No entry modals. Cookie notice as a slim bottom bar only if legally required |

---

## 14. Final design recommendation

**"The Daily Edition": a warm, editorial shopping newspaper.**
- **Identity.** Paper `#FAF8F4`, ink `#1C1B18`, **one indigo accent `#2E3A87`** for every action, marigold `#F2B33D` only for the editor's-pick mark, deal colour `#C2410C` only for discount text. Newsreader headlines ending in an indigo full stop, Inter for everything functional.
- **Homepage.** The dated "front page" hero with an editor's pick, then 8 verified deals, categories with budgets, a dark guides band, comparisons, recent rows, stores, "how we pick", an optional newsletter and the footer.
- **Page system.** Five templates (Front, Listing, Product, Article, Static).
- **Product card.** White 1:1 well, store and checked time, 2-line name, **editor's one-line reason**, honest price row, named-store CTA. Four variants from one data record.
- **Mobile.** A 2-column deal grid, a full-screen search sheet, a bottom-sheet filter, and a sticky price bar on product pages only. No floating widgets.
- **Content strategy.** Hub-and-spoke: deals feed product pages, product pages feed guides and comparisons, and a publishing threshold blocks thin pages.

**Why this is the strongest direction.**
- It takes the qualities that make the best K&S projects look expensive (restraint, serif authority, hairlines, band pacing, proof devices).
- It avoids the patterns that cheapen even their own work (widgets, countdowns, gradients, glass).
- It is easy to build with Astro SSG: almost no JS, two fonts, static search.
- The editorial guides and comparisons are exactly the content that drove enquiries in KSK's reported data (articles 23%) and Pulpcraft's growth. For us those pages become **affiliate conversion surfaces and AdSense inventory that doesn't harm trust**.

| Decision | Inspired by reference | Original for us |
|---|---|---|
| Paper/dark band alternation, single accent | Luthra, SBM, K&S | Specific palette (indigo + marigold + paper) |
| Serif headlines + sans UI | Vardharma, Luthra, CorpBuddy | Newsreader + Inter choice; indigo full stop (adapted from K&S orange full stop) |
| Hairline borders | Vardharma, SBM, K&S | — |
| Counted filter pills, list rows | Vardharma | Applied to deals and stores with counts |
| Featured item in hero | Acuity, Zenith | Dated "front page" dateline concept; no countdown |
| Bento guides band | Luthra Spotlight | Placed as the single dark band |
| Snapshot table + sticky rail | Ocean Global, SBM, Zenith | "Deal snapshot" with last-checked data |
| Verification disclosures | Eqantech | "Price checked" timestamps on every card |
| Table of contents, FAQs, comparison tables in guides | Pulpcraft, KSK, Zenith | Quick-picks box + inline recommendation cards |
| Two-pane mega-menu | CorpBuddy | Opaque, categories only |
| Smart-hide header | K&S | — |
| Mobile sticky action bar | NYNJ, Zenith | Restricted to product pages |
| Editor's one-line reason on cards | — | **Original** |
| Publishing threshold / expired-deal handling | — | **Original** |
| Shop-by-budget band | — | **Original** (Indian query behaviour) |
| "How we pick" trust band | Eqantech (idea of visible proof) | Content and placement original |

---

## 15. Decisions requiring your approval

1. **Brand name and wordmark.** The blueprint uses a placeholder. A real name is needed before the logo, wordmark style and domain-driven copy ("The Morning Edition") are fixed.
2. **Palette.** Do you approve paper, ink, **indigo** and marigold? The main alternative would be a deep green accent, but that sits closer to Luthra and Pulpcraft.
3. **Fonts.** Do you approve **Newsreader + Inter**? The fallback pair would be Source Serif 4 + Inter.
4. **Homepage cuts.** Do you approve **removing "Trending products" and "Popular brands"**, and merging "Featured deal" into the hero?
5. **Mobile product grid.** 2 columns (recommended) or 1 column?
6. **Newsletter.** Include "The Morning Edition" at launch, or defer until we can actually send it?
7. **Store logos.** Use text-only store names until logo usage rights are confirmed (recommended)?
8. **Product page publishing threshold.** Do you approve the rule that no product page goes live without an editor's take plus a link to a guide or comparison?
9. **Research gap.** Is it fine to proceed without the 8 uninspected case studies, or should we run a short follow-up on Atharkhan and Sonia Gehlot first?
