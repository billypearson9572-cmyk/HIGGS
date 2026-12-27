# Action plan: voltaradigital.com

From the audit of 27 December 2026. Health score 60/100.

## Already applied on this branch (27 December 2026)

These are in the code and tested on a local build. They go live when the branch is merged and deployed.

- Homepage video moved out of the HTML into its own file: the page drops from 3.78 MB to 0.76 MB
- Blog card titles link to their post pages; the in-page reader still opens on click
- `.html` URLs redirect to the clean URLs and every menu link uses the clean URL
- `lang="en-GB"` on all redesigned pages, before and after render
- `llms.txt` replaced with the updated version

Still open from the quick wins: new titles and descriptions (wording needs approval) and analytics on the redesigned pages.

## Quick wins (days 1 to 7)

Depends on: Nothing. Leading indicator: Search Console shows all 11 sitemap URLs indexed.

| Task | Priority | Effort | Surface | Check |
|---|---|---|---|---|
| Move the homepage video out of the HTML bundle | High | Medium | Codebase/CMS | Homepage HTML under 2 MB |
| Link the blog cards to their posts | High | Low | Codebase/CMS | Crawl reaches all three /blog/* URLs |
| Replace llms.txt | Medium | Low | Codebase/CMS | agentic_check llms-txt: pass |
| Redirect .html URLs and fix menu hrefs | Medium | Low | Codebase/CMS | /services.html returns 308 |
| Add lang="en-GB" to redesigned pages | Medium | Low | Codebase/CMS | documentElement.lang is en-GB |
| Apply new titles and descriptions | Medium | Low | Codebase/CMS | Titles 30 to 60 characters, descriptions 160 or fewer |
| Add analytics to redesigned pages and verify Search Console | Medium | Low | Codebase/CMS | Page views recorded; property verified |

## Strategic investments (weeks 2 to 3)

Depends on: Founder details and profile URLs (TO CONFIRM). Leading indicator: Brand search returns the site and owned profiles.

| Task | Priority | Effort | Surface | Check |
|---|---|---|---|---|
| Create LinkedIn page, Google Business Profile and directory listings; add sameAs | High | Medium | Off-Site Accounts | Brand search shows the site and owned profiles |
| Add founder section to /about and real bylines | High | Low | Codebase/CMS | Named person visible on /about |
| Add Service, AboutPage, ContactPage and Breadcrumb schema | Medium | Low | Codebase/CMS | Rich Results Test passes |
| Add pricing FAQ to /services | High | Low | Codebase/CMS | Six questions answered on page |

## Strategic investments (month 2)

Depends on: Phase 2 proof and profiles. Leading indicator: First impressions for AI receptionist and text-back queries in Search Console.

| Task | Priority | Effort | Surface | Check |
|---|---|---|---|---|
| Publish AI receptionist and missed-call text-back pages | High | Medium | Codebase/CMS | Pages indexed |
| Publish four supporting articles from the keyword table | High | High | Codebase/CMS | Posts live and linked from /blog |
| Write two case studies with numbers | High | Medium | Codebase/CMS | Case studies linked from homepage |
| Split the bundle into cacheable files or rebuild pages in React | Medium | High | Codebase/CMS | Repeat page views under 100 KB |

## Ongoing

Depends on: Search Console access. Leading indicator: Health score trend.

| Task | Priority | Effort | Surface | Check |
|---|---|---|---|---|
| Re-run /seo audit on 2027-01-26 and compare scores | Medium | Low | Codebase/CMS | Health score above 75 |
| Review Search Console queries monthly and extend the keyword table with measured data | Medium | Low | Off-Site Accounts | Keyword table uses GSC as data_source |

## 30-day recheck: 26 January 2027

- Re-run the four search queries above plus "ai receptionist cost uk" and "missed call text back uk"
- Homepage HTML size under 2 MB
- Crawl reaches /blog/* posts
- agentic_check llms-txt passes
- Rich Results Test on /services
- Search Console coverage for all 11 sitemap URLs

Success thresholds: health score above 75, homepage HTML under 2 MB, zero orphaned sitemap URLs, brand search returns the site.
