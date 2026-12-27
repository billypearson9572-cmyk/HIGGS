# SEO audit: sofiamagazine.co.uk

Audited 27 December 2026 with claude-seo 3.0.1. **Partial audit: 17 of 48 pages**, because the site's host rate-limited requests.

## Executive verdict

**SEO health score: 66/100.** The writing and the page basics are good: unique titles, named authors, clean canonicals, a valid sitemap. What holds the site back is housekeeping and identity. Squarespace defaults have been left in place (local-business markup with a street address and phone number, placeholder menu names, random article URLs), images mostly have no alt text, and there is almost nothing on the site or off it that says who is behind the magazine.

- **Business type:** Publisher: UK digital lifestyle magazine for young women, with free articles and a paid seasonal issue subscription (Squarespace)
- **Biggest lever:** alt text on every article image plus a real About page and author profiles
- **Top three blockers:** local-business markup, empty image alts, no brand footprint in search

## Coverage and data limitations

| Item | Value |
|---|---|
| Pages fetched | 17 of 48 (homepage, article index, 9 articles, About, Plans, Seasonal Issues, Beauty, Contact, one issue page, /home) |
| Sitemap URLs | 47, plus 146 images |
| Tools used | render_page, sitemap_discovery, page_checks, content_quality, Playwright (lab render, mobile), WebSearch |
| Unavailable | Full link crawl (rate-limited), GSC, GA4, CrUX, PageSpeed Insights, DataForSEO, Backlink data |

- Partial audit: Squarespace rate-limited requests, so 17 of 48 pages were fetched (homepage, article index, 9 articles, 6 key pages, /home). Site-wide counts are lower bounds.
- The automated link crawl was blocked by the rate limit; internal linking and orphan pages were not measured.
- 404 handling was not verified (the test request was rate-limited).
- Only a mobile screenshot was captured; the desktop render hit the rate limit.
- No Search Console, GA4, CrUX, PageSpeed Insights or backlink data.
- WebSearch uses a US index, so UK rankings are unconfirmed.

## Score breakdown

| Category | Weight | Score | Points |
|---|---|---|---|
| Technical SEO | 22% | 74 | 16.3 |
| Content Quality | 23% | 70 | 16.1 |
| On-Page SEO | 20% | 72 | 14.4 |
| Schema / Structured Data | 10% | 50 | 5.0 |
| Performance (CWV) | 10% | 60 | 6.0 |
| AI Search Readiness | 10% | 55 | 5.5 |
| Images | 5% | 50 | 2.5 |
| **Total** | 100% | | **66** |

## Keyword opportunities

Search volume, difficulty and position are unmeasured. WebSearch uses a US index, so UK rankings are not confirmed.

| Keyword | Cluster | Intent | Difficulty (inferred) | Opportunity | Action |
|---|---|---|---|---|---|
| overnight heatless curls | Hair | Informational | High | Medium | Optimize existing URL |
| heatless curls for short hair | Hair | Informational | Medium | High | Create follow-up post |
| do hair oils help hair growth | Hair | Informational | Medium | Medium | Optimize existing URL |
| rebeauty app | Beauty news | Navigational | Low | High | Optimize existing URL |
| korean skincare products uk | Skincare | Commercial | High | Medium | Optimize existing URL |
| affordable makeup dupes uk | Makeup | Commercial | Medium | High | Optimize existing URL |
| affordable brands that are not fast fashion | Fashion | Commercial | Medium | High | Optimize existing URL |
| autumn capsule wardrobe on a budget | Fashion | Informational | Medium | Medium | Optimize existing URL |
| winter capsule wardrobe uk | Fashion | Informational | Medium | High | Create seasonal post |
| press tour outfits explained | Fashion | Informational | Low | High | Build the "Dressed in Reference" series into a hub |
| how to meditate at home for beginners | Wellbeing | Informational | High | Low | Optimize existing URL |
| how to regulate your nervous system | Wellbeing | Informational | High | Medium | Optimize existing URL |
| graduate cv tips uk | Lifestyle | Informational | Medium | Medium | Optimize existing URL |
| how to start decluttering when overwhelmed | Lifestyle | Informational | Medium | Medium | Optimize existing URL |
| digital magazine subscription for women uk | Brand offer | Commercial | High | Medium | Optimize existing URL |
| sofia magazine | Brand | Navigational | Medium | High | Build off-site profiles |

### Questions readers ask

Inferred, not from a live People Also Ask box.

| Question | Stage | Answered on site |
|---|---|---|
| What is the best way to do heatless curls overnight? | TOFU | Yes |
| Do heatless curls work on short or fine hair? | TOFU | No |
| What is the Rebeauty app and how does it work? | TOFU | Yes |
| What is in each issue of Sofia Magazine? | BOFU | No |
| How much does a Sofia subscription cost? | BOFU | Yes |
| Who writes Sofia Magazine? | MOFU | No |

## Competitor snapshot

Seen in search results: womanandhome.com, sheerluxe.com, whowhatwear.com.

| Dimension | Sofia | Competitors | Ahead |
|---|---|---|---|
| Named writers with profiles | Names on articles, no profile pages | Author pages with bios and credentials | Competitors |
| How-to format | Narrative articles of 770 to 1,340 words | "Tried and tested" framing with summary lists up top | Competitors |
| Image alt text | Mostly empty | Not measured | Not measured |
| Niche | Young women, weekly free article plus seasonal issue | Broad, high-volume publishing | Your site (focus) |

### Content gaps

| Topic | Gap | Priority | Effort |
|---|---|---|---|
| Founders and writers | Missing proof | High | Low |
| What is inside each issue | Thin coverage | High | Low |
| Series hubs (for example Dressed in Reference) | Missing page | Medium | Low |
| Seasonal follow-ups to posts that work | Thin coverage | Medium | Medium |
| Advertise with us | Missing page | Medium | Low |

## AI search readiness

- AI crawlers: allowed
- Content without JavaScript: yes
- llms.txt: missing (404)

### Search and entity grounding check (WebSearch proxy)

Point-in-time directional snapshot from a US web index; results vary by engine, session and location.

| Query | Type | Site appeared | Results led by |
|---|---|---|---|
| "Sofia Magazine" UK digital lifestyle magazine for women sofiamagazine.co.uk | Brand | No | womanandhome.com, dcthomson.co.uk (Stylist), sheerluxe.com |
| best way to do overnight heatless curls | Category | No | womanandhome.com, marieclaire.com, whowhatwear.com |
| Rebeauty app unused beauty products charity | Use-Case | No | eluxemagazine.com, beautybanks.org.uk, dazeddigital.com |

## Findings by category

### Technical SEO (74/100)

**Working:**
- HTTPS with HSTS; http and non-www both reach https://www.sofiamagazine.co.uk/ in a single 301
- robots.txt and sitemap.xml are valid; the sitemap lists 47 URLs and 146 images
- Every page checked has a self-referencing canonical and lang="en-GB"
- Content is in the HTML without JavaScript
- /home canonicalises to the homepage

**High: Two articles are published on random-string URLs**

The sitemap lists /all-articles/ycrhz94609ezdll4za627q7aow2o39 and /all-articles/89rra34ho1igf11s4e7p1qzx0fpla1. These are Squarespace auto-generated slugs that were never edited, so the URL carries no keyword and looks untrustworthy in results.

- Fix: Edit the URL slug of both posts in Squarespace to a readable one and add a URL mapping (Settings, Developer Tools, URL Mappings) from the old slug to the new one with a 301.
- Effort: Low
- Check: Both old URLs 301 to readable URLs; the sitemap lists only readable slugs.

**Medium: Homepage HTML is 2.4 MB uncompressed, 2 MB of it whitespace**

The homepage is 2,456,381 bytes before compression (102 KB over the wire). About 1.99 MB is runs of spaces inside Squarespace style attributes, mostly in the header and menu. Googlebot reads the first 2 MB of uncompressed HTML: the main content starts at byte 976,000 and "Recent Articles" at 1.68 MB, so the lower sections and footer fall outside what Google reads. Three other pages are heavy too: one article is 1.42 MB, another 0.9 MB, and /contact 0.8 MB.

- Fix: Simplify the header: the two folder menus (see the next finding) and per-block style overrides are what inflate it. Rebuild the navigation with fewer nested dropdowns and re-save the homepage sections, then re-measure.
- Effort: Medium
- Check: curl -s https://www.sofiamagazine.co.uk/ | wc -c returns under 2,000,000.

**Medium: Placeholder navigation folders are live**

The homepage links to /new-dropdown and /new-dropdown-1. These are the default names Squarespace gives a new navigation folder, so the folder URLs were never set.

- Fix: Rename both folders and their URL slugs to what they contain (for example /sections and /read).
- Effort: Low
- Check: No link on the homepage contains "new-dropdown".

**Low: Each category exists at two URLs**

/beauty, /fashion, /wellbeing and /lifestyle are in the sitemap alongside /all-articles/category/Beauty and the other category filters. Both sets list the same articles.

- Fix: Keep the designed pages (/beauty and so on) as the ones you link to, and point category labels on articles at them.
- Effort: Low
- Check: Article category labels link to /beauty style URLs.

**Info: The site rate-limits visitors after a handful of quick requests**

During this audit Squarespace returned 429 Too Many Requests after about five page requests in a row, and again at one request every 25 seconds. This limited the audit to 17 of 48 pages. Search engine crawlers are normally exempt, so it is not reported as a defect.

- Fix: No action. If Search Console ever shows 429 crawl errors, raise it with Squarespace support.
- Effort: Low
- Check: Search Console crawl stats show no 429 responses.

### Content Quality (70/100)

**Working:**
- Articles are 770 to 1,340 words with named authors and publication dates
- Content-quality check scores 81 to 94 with no filler or AI-pattern flags
- Steady cadence: roughly one article a week since August 2026
- Clear free and paid offer (£24.99 a year, or £9.99 an issue)

**High: The About page has 18 words of text**

/about is titled "Meet the Founders" but the readable text is one sentence and two buttons. For a magazine, who writes it is the main trust signal for readers, search engines and advertisers.

- Fix: Write the founders' story as text on the page: who they are, why Sofia exists, relevant experience, and how to contact the editors.
- Effort: Low
- Check: /about has at least 300 words and names each founder.

**Medium: Authors have no profile pages**

Articles name Viktoria Velkova and Carys Crandon, but the names are not linked and there is no page for either writer.

- Fix: Create a short page per writer (photo, bio, areas covered, links) and link each byline to it.
- Effort: Low
- Check: Every article byline links to an author page.

**Medium: Issue and plan pages say very little**

The Winter Issue product page has 21 words: no description of what is in the issue. /seasonal-issues has 103 words. The Plans page has an FAQ heading with no questions under it in the page source.

- Fix: Add a contents summary to each issue page (the features, the 18 articles, who it is for) and write out the FAQ answers as text.
- Effort: Low
- Check: Issue page has at least 150 words; FAQ shows at least four questions.

### On-Page SEO (72/100)

**Working:**
- Unique, well-written titles between 30 and 60 characters on almost every page
- Every page has a meta description and Open Graph tags
- Article titles are rewritten for search rather than copied from the headline

**Medium: The Winter Issue page contradicts itself**

The title tag and URL say "Winter Issue December 2026"; the heading on the page says "Winter Issue | January 2027".

- Fix: Decide which is right and make the title, URL and heading match.
- Effort: Low
- Check: Title, URL and H1 show the same month.

**Medium: /all-articles has 21 H1 headings; the homepage has 3**

Every article card on the index is marked up as an H1, and the homepage marquee repeats "Winter Issue" as H1 twice.

- Fix: Set card titles to H2 or H3 in the block settings and change the marquee text to a non-heading style.
- Effort: Low
- Check: Each page has one H1.

**Low: Several meta descriptions are too short to sell the click**

Examples: "Want to know how to meditate at home? Read our tips!" (52 characters) and "Here are some of our top tips for organising your week!" (55).

- Fix: Extend to 120 to 155 characters and say what the reader will get. Drafts are in fixes/04-titles-and-descriptions.csv.
- Effort: Low
- Check: Descriptions are 120 to 160 characters.

**Low: Generic titles on About and Contact**

"About | Sofia Magazine" (22 characters) and "Contact | Sofia Magazine" (24).

- Fix: Use the drafts in fixes/04-titles-and-descriptions.csv.
- Effort: Low
- Check: Both titles over 30 characters.

### Schema / Structured Data (50/100)

**Working:**
- Article markup on every post with headline, dates, author and publisher
- Product and Offer markup on the issue page
- Organization markup lists Instagram, TikTok and Facebook profiles

**High: The site declares itself a local business with a street address, mobile number and opening hours**

Every page carries LocalBusiness markup with a street address, a mobile number and shop opening hours, and Organization markup repeats the address and number. This comes from Squarespace's Business Information settings. A digital magazine is not a walk-in business, and if this is a home address it is being published to every crawler.

- Fix: In Squarespace, Settings, Business Information: clear the address, phone and opening hours unless you want them public. That removes the LocalBusiness block.
- Effort: Low
- Check: View source shows no LocalBusiness block and no street address.

**Medium: Article author is plain text and the image URL uses http**

"author" is a bare name instead of a Person, so it cannot be tied to a profile, and "image" starts with http://. Google's article guidelines ask for a Person or Organization author with a URL.

- Fix: Once author pages exist, add the snippet in fixes/02-article-schema.jsonld through per-post code injection, or use a Squarespace SEO plugin that outputs Person authors.
- Effort: Medium
- Check: Rich Results Test shows the author as a Person with a URL.

**Low: WebSite description is empty and there are no breadcrumbs**

The WebSite block has "description":"" and no page has BreadcrumbList.

- Fix: Fill in the site description under Settings, SEO.
- Effort: Low
- Check: WebSite block has a description.

### Performance (CWV) (60/100)

**Working:**
- Lab render on mobile: LCP 0.9 s, CLS 0.00 (unthrottled, data-centre connection)
- HTML is gzip-compressed: 102 KB over the wire for the homepage
- No horizontal scroll at 412 px

**Medium: The homepage makes 114 requests**

One mobile load triggered 114 network requests. On a slow phone connection that is what will decide real loading speed, more than the numbers above.

- Fix: Remove unused blocks, fonts and embeds from the homepage; check the result in PageSpeed Insights.
- Effort: Medium
- Check: PageSpeed Insights mobile LCP under 2.5 s.

**Medium: The first image on articles is lazy-loaded and many images have no dimensions**

On all nine articles checked the first image has loading="lazy", which delays the largest element, and three or more images per page have no width and height, which lets the layout jump.

- Fix: Squarespace sets this per block: use an image block for the lead image (not a gallery or summary block) and avoid custom code images without dimensions.
- Effort: Low
- Check: Lead image has no loading="lazy" attribute.

**Info: No field data**

PageSpeed Insights and CrUX were not available, so real-user Core Web Vitals are unmeasured.

- Fix: Check the Core Web Vitals report in Search Console.
- Effort: Low
- Check: Search Console shows "Good" URLs.

### AI Search Readiness (55/100)

**Working:**
- robots.txt names the AI crawlers but applies only the standard Squarespace rules to them, so none is blocked
- Articles are server-rendered and readable without JavaScript
- Named authors and dates on every article

**High: The brand does not surface in search**

A web search for "Sofia Magazine" UK digital lifestyle magazine returned woman&home, Stylist, SheerLuxe and Quine, and the search summary said it could not confirm the publication exists. The name also collides with the city and the given name.

- Fix: Build the entity: a Google Business Profile is not suitable, so use a LinkedIn company page, Pinterest (already part of the product), a Feedspot UK women's magazines submission, and guest features that link back with the full name "Sofia Magazine".
- Effort: Medium
- Check: A search for "Sofia Magazine UK" shows the site on page one.

**Low: No llms.txt**

/llms.txt returns 404. It is optional and Google ignores it, but it is a cheap way to tell assistants what the site is.

- Fix: Squarespace cannot host a root text file directly; skip this unless you move platform.
- Effort: Low
- Check: Not applicable on Squarespace.

**Medium: Articles are not built to be quoted**

Guides such as the heatless curls and meditation pieces compete with woman&home and Marie Claire. Those open with a direct answer and a summary list; a short answer box at the top of each guide is what assistants and featured snippets lift.

- Fix: Open each how-to with a two or three sentence answer and a bulleted summary of the steps.
- Effort: Low
- Check: Each guide starts with a summary block.

### Images (50/100)

**Working:**
- Images are served from the Squarespace CDN with responsive sizes
- The image sitemap lists 146 images

**High: Most article images have empty alt text**

On the nine articles checked, five or six of the seven or eight images on each page have alt="". For beauty and fashion content, image search is a real traffic source and this gives it nothing to work with.

- Fix: Add a descriptive alt to every content image (what is shown, plus the product or look name).
- Effort: Medium
- Check: page_checks reports zero empty alts on content images.

**Low: The issue cover uses its filename as alt text**

The Winter Issue cover has alt "Sofia Magazine (1).png".

- Fix: Change it to describe the cover, for example "Sofia Magazine Winter Issue cover".
- Effort: Low
- Check: Alt text contains no ".png".

**Low: The social share image is a 500 px logo on an http URL**

og:image on the homepage is a 500 by 500 logo served from http://.

- Fix: Upload a 1200 by 630 social sharing image under Settings, Social Sharing.
- Effort: Low
- Check: og:image is https and at least 1200 px wide.
