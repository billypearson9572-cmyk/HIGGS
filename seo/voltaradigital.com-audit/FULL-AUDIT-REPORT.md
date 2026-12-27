# SEO audit: voltaradigital.com

Audited 27 December 2026 with claude-seo 3.0.1.

## Executive verdict

**SEO health score: 60/100.** The technical base is sound: HTTPS, redirects, robots, sitemap and canonicals all pass, and the content is readable without JavaScript. Two things hold the site back. The homepage ships a 3 MB video inside its HTML, which takes it past Googlebot's 2 MB limit, and the site has no pages, proof or outside profiles for the terms the growth plan sells.

- **Business type:** B2B service: AI automation agency for UK small businesses (productised monthly plan)
- **Biggest lever:** dedicated pages and articles for AI receptionist and missed-call text-back, backed by a visible founder and outside profiles
- **Top three blockers:** oversized homepage HTML, orphaned blog posts, no brand footprint in search

## Coverage and data limitations

| Item | Value |
|---|---|
| Pages crawled | 17 (9 unique pages plus 8 `.html` duplicates), all 200 |
| Extra pages checked by hand | /leads, /book, 3 blog posts, 404 behaviour |
| Sitemap URLs | 11 |
| Tools used | render_page, crawl_site, sitemap_discovery, transport_check, page_checks, content_quality, agentic_check, preload_check, keyword_discover, Playwright (lab render), WebSearch |
| Unavailable | GSC, GA4, CrUX, PageSpeed Insights (keyless rate limit), DataForSEO, Backlink data |

- No Search Console, GA4 or CrUX access: traffic, indexation and real-user speed are unmeasured.
- PageSpeed Insights rejected the keyless request; performance findings come from page weight and an unthrottled lab render.
- WebSearch uses a US index and ignored the site: operator, so UK rankings and index status are unconfirmed.
- TLS certificate details were not read because the audit ran behind a proxy.
- Two sub-resources returned 403 during the render test after the crawl burst; both returned 200 on a slow retry, so they are not reported as defects.
- No backlink data source was available.

## Score breakdown

| Category | Weight | Score | Points | Takeaway |
|---|---|---|---|---|
| Technical SEO | 22% | 68 | 15.0 | Solid base; homepage size and duplicate URLs need fixing |
| Content Quality | 23% | 58 | 13.3 | Clear offer, thin proof and little on the plan's features |
| On-Page SEO | 20% | 62 | 12.4 | Generic titles, long descriptions |
| Schema / Structured Data | 10% | 45 | 4.5 | Homepage only |
| Performance (CWV) | 10% | 50 | 5.0 | Lab-only estimate; page weight is the issue |
| AI Search Readiness | 10% | 60 | 6.0 | Crawlable, but stale llms.txt and no brand footprint |
| Images | 5% | 70 | 3.5 | Few images; one oversized logo |
| **Total** | 100% | | **60** | |

## Keyword opportunities

Search volume, difficulty and position are unmeasured: no Search Console or paid keyword tool is connected. WebSearch uses a US index, so UK rankings are not confirmed.

| Keyword | Cluster | Intent | Difficulty (inferred) | Opportunity | Seen ranking | Action |
|---|---|---|---|---|---|---|
| ai receptionist for small business uk | AI receptionist | Commercial | High | High | Not observed (WebSearch, US index) | Create dedicated page |
| ai receptionist cost uk | AI receptionist | Commercial | Medium | High | Not checked | Create pricing guide |
| ai receptionist for tradespeople | AI receptionist | Commercial | Medium | High | Not checked | Create sector page |
| missed call text back uk | Missed-call text-back | Commercial | Medium | High | Not observed (WebSearch, US index) | Create dedicated page |
| what is missed call text back | Missed-call text-back | Informational | Low | Medium | Not checked | Create explainer post |
| lead response time calculator | Speed to lead | Informational | Medium | High | Not observed (WebSearch, US index) | Optimize existing URL |
| speed to lead calculator | Speed to lead | Informational | Medium | High | Not observed (WebSearch, US index) | Optimize existing URL |
| how fast should you respond to leads | Speed to lead | Informational | Medium | Medium | Not checked | Create post linking to calculator |
| cost of missed calls small business | Speed to lead | Informational | Low | Medium | Not checked | Create post |
| instant lead follow up software | Lead follow-up | Commercial | High | Medium | Not checked | Add section to services |
| automated review requests small business | Reviews | Commercial | Medium | Medium | Not checked | Create post |
| free website for small business uk | Website | Commercial | High | Medium | Not checked | Optimize existing URL |
| website and lead system monthly fee | Website | Commercial | Low | Medium | Not checked | Optimize existing URL |
| ai automation agency uk | Agency | Commercial | High | Medium | Not checked | Optimize existing URL |
| ai automation for small business | Agency | Informational | High | Low | Not checked | Optimize existing URL |
| voltara digital | Brand | Navigational | Low | High | Not observed in results (WebSearch) | Build off-site profiles |

### Questions buyers ask

Inferred from search results and competitor pages, not from a live People Also Ask box.

| Question | Stage | Answered on site |
|---|---|---|
| How much does an AI receptionist cost in the UK? | MOFU | No |
| What is missed-call text-back and does it work? | TOFU | No |
| How quickly should a business reply to a new enquiry? | TOFU | Yes |
| What do I get for £300 a month? | BOFU | Yes |
| Is the website really free, and who owns it if I cancel? | BOFU | No |
| Can an AI receptionist book jobs into my calendar? | MOFU | No |

## Competitor snapshot

Sites seen in search results for the category queries: fasthosts.co.uk, moneypenny.com, justcall.io.

| Dimension | Voltara | Competitors | Ahead |
|---|---|---|---|
| Dedicated AI receptionist page | None (a section of the homepage and /services) | Fasthosts has a product page plus at least five supporting blog posts | Competitors |
| Published pricing | £300 a month flat, no setup fee, no contract | From £39 to £49 a month, usually with per-call or per-minute charges on top | Your site (clarity), competitors (entry price) |
| Free calculator | /calculator, 213 words of supporting text | EngageBay, JustCall, Famulor and Skipcall all offer one with a supporting article | Competitors |
| Scope of offer | Website, receptionist, follow-up, text-back, reviews and inbox in one plan | Single-feature tools | Your site |

### Content gaps

| Topic | Gap | Format | Priority | Effort |
|---|---|---|---|---|
| AI receptionist | Missing page | Service page | High | Medium |
| Missed-call text-back | Missing page | Service page | High | Low |
| Pricing and FAQ | Missing page | FAQ section | High | Low |
| Client results | Missing proof | Case study | High | Medium |
| Lead response time guide | Thin coverage | Guide | Medium | Low |
| Sector pages (trades, clinics, salons) | Missing page | Landing page | Medium | Medium |

## AI search readiness

- AI crawlers: all allowed (no named groups in robots.txt)
- Content without JavaScript: yes, 1,204 words on the homepage
- llms.txt: present, fails the format check, out of date
- Lighthouse Agentic Browsing score: not measured

### Search and entity grounding check (WebSearch proxy)

Point-in-time directional snapshot from a US web index; results vary by engine, session and location.

| Query | Type | Site appeared | Notes |
|---|---|---|---|
| "Voltara Digital" | Brand | No | Search summary stated it found no company called Voltara Digital |
| site:voltaradigital.com | Brand | No | Operator not honoured by the search tool; indexation unconfirmed |
| AI receptionist for small business UK monthly plan missed call text back | Category | No | Results led by fasthosts.co.uk, techradar.com, whito.co.uk |
| lead response time calculator speed to lead revenue lost | Use-Case | No | Results led by engagebay.com, justcall.io, close.com |

### Off-site entity consistency

No owned outside profiles were found or are linked from the site. On-site contradictions:

- llms.txt lists seven project-based services; the homepage sells one £300 a month growth plan plus custom automation
- llms.txt calls the contact offer a "free marketing audit"; the contact page offers a free audit video of the enquiry route
- Blog meta description says "social media marketing"; the site no longer leads with it

## Top fixes you can paste

1. **llms.txt:** replace `public/llms.txt` with `fixes/03-llms.txt`.
2. **Titles and descriptions:** `fixes/04-titles-and-descriptions.csv`.
3. **Service schema:** `fixes/02-service-schema.jsonld` in the head of `/services`.
4. **Duplicate URLs:** `fixes/06-html-redirects.md`.
5. **Language:** change `<html>` to `<html lang="en-GB">` in each `public/v2/*.html`.

## Findings by category

### Technical SEO (68/100)

**Working:**
- HTTPS everywhere; http and www both reach https://voltaradigital.com/ in one hop (308 / 307)
- robots.txt returns 200, allows all crawlers and declares the sitemap
- sitemap.xml is valid with 11 URLs, all returning 200
- Every indexable page has a self-referencing canonical; the .html duplicates canonicalise to the clean URL
- Unknown URLs return a real 404
- HSTS, X-Content-Type-Options, X-Frame-Options, Referrer-Policy and Permissions-Policy are all sent
- Core content and links are in the HTML before JavaScript runs (1,204 words on the homepage)

**High: Homepage HTML is 3.78 MB, over Googlebot's 2 MB HTML limit**

https://voltaradigital.com/ serves 3,780,224 bytes of HTML (2.79 MB over the wire). 3.02 MB of it is one MP4 video embedded as text inside the page bundle. Googlebot reads only the first 2 MB of an HTML file, so the bundle is cut off mid-way and the designed page cannot render for Google; it sees only the plain fallback block at the top. The text, title, canonical and JSON-LD sit in the first 12 KB, so indexing still works, but Google cannot see the page as visitors do.

- Fix: Take the video out of the HTML bundle and serve it as a normal file (/vsl/... or a hosted player) loaded on demand. That alone brings the homepage to about 0.75 MB, the same as the other pages.
- Effort: Medium. Surface: Codebase/CMS
- Check: curl -s https://voltaradigital.com/ | wc -c returns under 2,000,000; URL Inspection in Search Console shows the designed page in the rendered screenshot.

**High: The three blog posts are orphaned**

/blog lists the three article titles as plain text with no links, in both the fallback HTML and the rendered page. The crawl of 17 pages reached no /blog/* URL. The cards open each post inside /blog with a click handler and no URL, so the standalone post pages are reachable only through sitemap.xml and get no internal link equity.

- Fix: Make each card on /blog a link to its post (/blog/word-of-mouth-ceiling, /blog/social-media-that-sells, /blog/automate-your-admin) in the page design and in the #voltara-content fallback.
- Effort: Low. Surface: Codebase/CMS
- Check: Re-run the crawl: the three /blog/* URLs appear with at least one inlink each.

**Medium: Navigation links point at .html duplicates of every page**

After JavaScript runs, the menu links are index.html, services.html, about.html, and so on. Each of those returns 200 with the same content as the clean URL (8 duplicate pairs in the crawl). The canonical tags point to the clean URLs, which contains the damage, but every menu click lands visitors and crawlers on the duplicate.

- Fix: Rewrite the hrefs to clean URLs in voltara.js after render, and turn the /:page.html rewrite in next.config.ts into a permanent redirect to the clean URL. See fixes/06-html-redirects.md.
- Effort: Low. Surface: Codebase/CMS
- Check: curl -sI https://voltaradigital.com/services.html returns 308 with location /services; rendered menu hrefs contain no ".html".

**Medium: Redesigned pages declare no language**

The eight redesigned pages open with a bare <html> tag, and the rendered DOM also has an empty lang. The older React pages (/blog/*, /growth, /leads) correctly use lang="en".

- Fix: Add lang="en-GB" to the <html> tag of each file in public/v2 and re-apply it in voltara.js after the bundle swaps the document.
- Effort: Low. Surface: Codebase/CMS
- Check: document.documentElement.lang returns "en-GB" in the browser console on every page.

**Medium: Title, canonical and JSON-LD survive rendering only if voltara.js loads**

The design bundle replaces the whole document when it renders, wiping the head. voltara.js puts the title, canonical and JSON-LD back. In one of two test renders voltara.js did not load and the rendered page had an empty title, no canonical and no JSON-LD. (That failure was a 403 caused by this audit's own burst of requests; it cleared on a slow retry.) The viewport tag is also only added by the bundle at render time.

- Fix: Longer term, export the redesign as real static HTML or React pages so metadata does not depend on a script. Short term, inline the head-restore code in each page instead of loading it from voltara.js.
- Effort: High. Surface: Codebase/CMS
- Check: Block voltara.js in DevTools and reload: document.title and the canonical link are still present.

**Medium: No visitor analytics on the redesigned pages**

Vercel Analytics is wired into the React layout (src/app/layout.tsx), but the redesigned pages are static files that bypass that layout, and no analytics script was requested when the homepage rendered. The main pages are currently unmeasured.

- Fix: Load the Vercel Analytics script from voltara.js (or the static pages) and connect Google Search Console for the domain.
- Effort: Low. Surface: Codebase/CMS
- Check: A page view for / appears in Vercel Analytics; Search Console shows the property verified.

**Low: No Content-Security-Policy header**

transport_check found every other security header but no CSP.

- Fix: Add a CSP once the bundle approach is settled (the current bundle needs blob: and inline scripts, so a strict policy would break it).
- Effort: Medium. Surface: Codebase/CMS
- Check: curl -sI shows a content-security-policy header and the pages still render.

### Content Quality (58/100)

**Working:**
- Clear, specific offer with a real price (£300 a month, no setup fee, no contract)
- Copy scores 73 to 83 on the content-quality check with no filler or AI-pattern flags
- A genuinely useful free tool (lead response calculator)
- Privacy policy present

**High: Little evidence of who is behind the business**

No named person on the indexable pages, no phone number, no address, no social profiles (sameAs is empty), and blog posts are bylined "Voltara Digital". The About page is 489 words. For a service that asks to run a firm's phone line and enquiries, Google's quality guidelines and AI assistants both look for an identifiable, verifiable business.

- Fix: Add a founder section with name, photo and background to /about, byline the posts with a real author, and publish the company's LinkedIn and any other live profiles. Add a registered company name and number if there is one.
- Effort: Low. Surface: Codebase/CMS
- Check: About page shows a named founder; Organization JSON-LD has at least two working sameAs links.

**High: The blog does not cover what the business now sells**

Three posts, dated April and May 2026, on word of mouth, social media and admin automation. Nothing on AI receptionists, missed-call text-back, lead response time or review automation, which are the growth plan. The blog description still says "social media marketing".

- Fix: Publish one article per growth-plan component, each answering a question a buyer searches (see the keyword table and content gaps).
- Effort: High. Surface: Codebase/CMS
- Check: At least four new posts live, each linked from /blog and from the matching section of /services.

**Medium: One testimonial and no case studies**

The homepage carries a single testimonial (Meridian). There are no before-and-after numbers or named results anywhere.

- Fix: Write up the first two or three client results as short case studies with real numbers and permission to name the client.
- Effort: Medium. Surface: Codebase/CMS
- Check: A /results or case-study page exists and is linked from the homepage.

**Low: Podcast page has no episodes**

/podcast (495 words) describes the Stateside show but lists no episodes or platform links.

- Fix: Keep it out of the main menu until the first episode is published, or add a launch date.
- Effort: Low. Surface: Codebase/CMS
- Check: Page lists at least one episode with a working link.

**Low: Calculator and blog index are thin**

/calculator has 213 words of static text and /blog has 189.

- Fix: Add a short explanation under the calculator: how the number is worked out and what a good response time is.
- Effort: Low. Surface: Codebase/CMS
- Check: Calculator page exceeds 400 words of visible text.

### On-Page SEO (62/100)

**Working:**
- Every page has exactly one H1
- Every page has a unique title and meta description
- Open Graph and Twitter card tags on all main pages
- Campaign pages (/growth, /leads, /book) are correctly noindexed

**Medium: Generic titles on Services, About and Blog**

"Services · Voltara Digital" (26 characters), "About · Voltara Digital" (23) and "Blog · Voltara Digital" (22) say nothing about what is offered. The homepage title is 73 characters and will be cut off in results.

- Fix: Use the proposed titles in fixes/04-titles-and-descriptions.csv.
- Effort: Low. Surface: Codebase/CMS
- Check: Titles are 30 to 60 characters and name the service.

**Medium: Six meta descriptions run past 160 characters**

Homepage (200), Services (178), Calculator (174), Contact (170), About (165) and one blog post. The key points at the end (price, "no contract") get truncated.

- Fix: Use the proposed descriptions in fixes/04-titles-and-descriptions.csv.
- Effort: Low. Surface: Codebase/CMS
- Check: All descriptions are 160 characters or fewer.

**Low: Blog post titles exceed 60 characters and posts have no share image**

All three post titles overflow once " · Voltara Digital" is appended, and page_checks found no og:image on any post, so shared links show no preview.

- Fix: Drop the brand suffix on posts and point og:image at /opengraph-image.
- Effort: Low. Surface: Codebase/CMS
- Check: Post titles under 60 characters; og:image present in the post HTML.

**Low: Homepage sends its main calls to action to a noindexed page**

"See the plan" and "Watch how it works" both link to /growth, which is noindex and has og:url set to the homepage. That is fine for an ad landing page, but it means the plan has no indexable page of its own beyond a section of /services.

- Fix: Decide whether the growth plan should rank. If yes, give it an indexable page (or make /services the plan page) and link the CTAs there.
- Effort: Medium. Surface: Codebase/CMS
- Check: The plan's main page returns index, follow.

### Schema / Structured Data (45/100)

**Working:**
- Homepage has valid Organization and WebSite JSON-LD
- Blog posts have BlogPosting, WebPage and BreadcrumbList

**Medium: Seven of the eight main pages have no structured data**

Only the homepage carries JSON-LD among the redesigned pages. /services, /about, /blog, /calculator, /contact, /podcast and /privacy have none.

- Fix: Add Service with an Offer to /services (fixes/02-service-schema.jsonld), AboutPage to /about, ContactPage to /contact and BreadcrumbList to all.
- Effort: Low. Surface: Codebase/CMS
- Check: Google Rich Results Test finds the new types on each URL.

**Medium: Organization has no sameAs links**

siteConfig.socials is empty, so the Organization entity is not tied to any outside profile. This is the main way search engines and assistants confirm which "Voltara" this is.

- Fix: Fill in the live profile URLs in src/config/site.ts and the homepage JSON-LD (fixes/01-organization-schema.jsonld).
- Effort: Low. Surface: Codebase/CMS
- Check: sameAs array lists live profile URLs that link back to the site.

### Performance (CWV) (50/100)

**Working:**
- Lab render on a fast connection: LCP 0.4 s mobile and 0.6 s desktop, CLS 0.00 to 0.01
- Brotli compression on HTML
- The LCP element is the H1 text, not an image

**High: Homepage downloads 2.79 MB before it can render the design**

The compressed HTML document alone is 2,786,164 bytes because of the embedded video. On a typical 4G phone that is several seconds of download before the bundle can unpack. Lab numbers above were taken unthrottled on a data-centre connection and flatter the page.

- Fix: Same fix as the 2 MB finding: move the video out of the bundle and lazy-load it.
- Effort: Medium. Surface: Codebase/CMS
- Check: Homepage document transfer size under 300 KB in DevTools; PageSpeed Insights mobile LCP under 2.5 s.

**Medium: Every other redesigned page is about 720 KB of HTML**

/services, /about, /blog, /calculator, /contact and /podcast each ship fonts and scripts as text inside the HTML, so nothing is cached between pages. Each navigation re-downloads the lot.

- Fix: Export fonts, scripts and images as separate cacheable files.
- Effort: High. Surface: Codebase/CMS
- Check: Second page view transfers under 100 KB.

**Low: Logo is a 241 KB PNG shown at 39 by 34 pixels**

/public/voltara-mark.png is 241,561 bytes for a mark displayed at icon size.

- Fix: Export it at 2x display size as WebP or SVG (a few KB).
- Effort: Low. Surface: Codebase/CMS
- Check: Logo request under 10 KB.

**Info: No field data available**

PageSpeed Insights refused the keyless request (rate limit) and no CrUX or Search Console access is configured, so real-user Core Web Vitals are unmeasured.

- Fix: Add a Google API key via /seo google setup and re-run.
- Effort: Low. Surface: Off-Site Accounts
- Check: pagespeed_check.py returns lab and field metrics.

### AI Search Readiness (60/100)

**Working:**
- All AI crawlers are allowed by robots.txt
- Page content is readable without JavaScript
- llms.txt exists and returns 200
- Clear, quotable offer statement with a price

**Medium: llms.txt is out of date and has no parseable links**

agentic_check fails it: "contains no Markdown links" (15 malformed link lines). It describes the old seven-service line-up, says engagements are "project-based", and never mentions the £300 a month growth plan, the calculator or the podcast. The #sales-automation style anchors it points to were not found in the /services source. An assistant reading it gets a different business from the one on the homepage.

- Fix: Replace it with fixes/03-llms.txt.
- Effort: Low. Surface: Codebase/CMS
- Check: agentic_check.py reports llms-txt: pass.

**High: The brand does not surface in search**

A web search for "Voltara Digital" returned no result for voltaradigital.com. Results were other companies called Voltara (Swiss home energy, an Indonesian electrical app) and near-names (Voltera Digital Inc., Volteo Digital). With no outside profiles, assistants have nothing to ground the entity on.

- Fix: Create and complete LinkedIn company page, Google Business Profile, Companies House listing if incorporated, and two or three UK directories, all with the same name, description and site link.
- Effort: Medium. Surface: Off-Site Accounts
- Check: A search for "Voltara Digital" shows the site and at least two owned profiles on page one.

**Medium: No question-and-answer content for assistants to cite**

There is no FAQ on the site. Buyers ask "how much does an AI receptionist cost", "what is missed-call text-back" and similar; competitors (Fasthosts, for example) publish direct answers and a Markdown version of their page.

- Fix: Add a short FAQ to /services answering the pricing and how-it-works questions in two or three sentences each.
- Effort: Low. Surface: Codebase/CMS
- Check: /services contains at least six question headings with direct answers.

### Images (70/100)

**Working:**
- No content image is missing alt text
- Open Graph image is generated and returns 200 (68 KB PNG)

**Low: Oversized logo file**

voltara-mark.png is 241 KB for a 39 px icon (also listed under Performance).

- Fix: Re-export small.
- Effort: Low. Surface: Codebase/CMS
- Check: File under 10 KB.

**Low: The site has almost no real imagery**

The redesigned pages show only the logo. There are no photos of the founder, the product in use or client work, which also weakens trust signals.

- Fix: Add a founder photo and two or three product screenshots with descriptive alt text.
- Effort: Low. Surface: Codebase/CMS
- Check: About and Services pages each include at least one content image with alt text.

### Supplementary

- **Backlinks:** not measured.
- **Search experience:** Homepage matches a commercial "what is this and what does it cost" intent well. There is no page matching informational searches about the individual features.
- **Mobile visual check:** Mobile render at 412 px fits the screen. 11 links or buttons are under 24 px in one dimension. Screenshots are in `screenshots/`.
