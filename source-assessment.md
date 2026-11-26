# Huntr employer source assessment

Validated: 2026-10-10 (America/Los_Angeles).

Maintenance record for the default employer-source expansion.

## Decision

Add the 12 employers below to both scanner copies. All 12 returned nonempty, readable public posting feeds through the existing scanner adapters in Microsoft Edge. No new adapter or proxy is needed.

Discovery reference: [Huntr hidden job market article](https://huntr.co/blog/hidden-job-market) and its [linked employer list](https://docs.google.com/spreadsheets/d/1Nyk98gBbCEM5iIBABhcjhdXLP5aAwMWICUgpNLdUnrM/edit#gid=1119345904). The article is a discovery lead; its claims about LinkedIn coverage and remote availability were not independently certified.

## Added employers

| Employer | Source identifier | Postings fetched | Careers evidence |
| --- | --- | ---: | --- |
| MetaLab | `greenhouse|metalab` | 4 | [Careers page](https://www.metalab.com/careers) |
| Skylight | `greenhouse|skylighthq` | 6 | [Careers page](https://skylight.digital/careers/join/) |
| Truss | `greenhouse|trussworksinc` | 2 | [Careers page](https://truss.works/jobs) |
| Evergreen Action | `greenhouse|evergreenaction` | 5 | [Careers page](https://job-boards.greenhouse.io/evergreenaction) |
| Headlands Technologies | `greenhouse|headlandstechnologiesllc` | 8 | [Careers page](https://job-boards.greenhouse.io/headlandstechnologiesllc) |
| Horizon Industries | `greenhouse|horizonindustrieslimited` | 29 | [Careers page](https://hil.us/careers/) |
| Trigger.dev | `ashby|triggerdev` | 6 | [Careers page](https://jobs.ashbyhq.com/triggerdev) |
| Rerun | `ashby|rerun` | 7 | [Careers page](https://rerun.io/careers) |
| SpruceID | `ashby|spruceid` | 5 | [Careers page](https://jobs.ashbyhq.com/spruceid) |
| Epoch AI | `lever|epoch-ai` | 9 | [Careers page](https://epoch.ai/about/careers) |
| IDMWORKS | `lever|idmworks` | 7 | [Careers page](https://jobs.lever.co/idmworks) |
| Aerolab | `recruitee|aerolab` | 3 | [Careers page](https://aerolab.recruitee.com/) |

Aerolab currently returns three talent-pool postings; these are not proof of three active vacancies. IDMWORKS also includes future-opportunity postings. Existing role, location, salary and age filters still decide what surfaces. Headlands Technologies currently returns no postings classified remote by the scanner.

## Scope and exclusions

- Reviewed all 263 entries in the public employer list; checked public careers links for supported ATS feeds. Some pages could not be verified (HTTP errors, timeouts or access restrictions), and custom or unsupported boards remain outside this expansion. This is a verified subset, not an assertion that every possible feed was found.
- Linear and Inngest already existed in both copies and were not duplicated.
- Four Kitchens, Very Big Things, Brigid Collins Family Support Center and Identity Fusion linked BambooHR boards, but browser fetches failed (`TypeError: Failed to fetch`); they were not added.
- Balena returned an empty public Workable feed; it was not added.
- Skylight was corroborated through its official [Greenhouse job posting](https://job-boards.greenhouse.io/skylighthq/jobs/4731035005). Truss links its board through an embedded Greenhouse script on its careers page.
- The copies retain their previous differences: the personal scanner has career-specific defaults; the product starts with blank keyword fields. No existing filters or user settings were changed.

## Live validation

Microsoft Edge 154.0.4258.62 loaded each actual HTML file through `file://`. Tests used live network requests, normal browser security, no proxy and no mocked responses.

| Check | Personal scanner | Product scanner |
| --- | ---: | ---: |
| Added sources succeeding | 12/12 | 12/12 |
| Postings fetched per scan | 91 | 91 |
| Source issues / raw run errors | 0 / 0 | 0 / 0 |
| 1-day defaults: surfaced rows | 0 | 0 |
| 30-day defaults: surfaced rows | 1 review | 0 |
| 30-day targeted export test: surfaced rows | 1 review | 2 review |
| Export CSV data rows validated | 1 | 2 |

The targeted export test explicitly supplied Program Manager, Project Manager, Technical Product Manager, AI Enablement Manager and TOPM title terms; AI Enablement, Operations and Delivery related terms; cross-functional, stakeholder management and roadmap body terms. It retained US remote and the $170,000 salary selection. These were isolated test settings, not changes to the shipped defaults or the user browser profile. Test output is functional proof, not a recommendation to apply to those roles.

Validation also confirmed:

- Titles, apply URLs, descriptions and parseable timestamps for every posting in the added feeds.
- Actual result-table rows agree with the engine state.
- CSV row counts match surfaced rows; all rows have 16 columns and populated title, full description and HTTPS apply URL.
- Saved source lists in both array and text formats retain custom entries and keywords, receive all 12 additions, and deduplicate through the existing source parser.
- No browser JavaScript errors.
- Only source-list insertions changed the HTML files; previous copy-specific changes were preserved.

The one-day daily scan did not find matches under the defaults. A fetched posting is not a guaranteed remote role, suitable role, new vacancy or interview. The added feeds are working; posting freshness and suitability remain separate questions.

## Tested file hashes

| Copy | SHA-256 |
| --- | --- |
| local | `b0817f7187dfa4e4529abcc188a2a3aca4fa63d04da26c5b28432561d871ff88` |
| product | `e8e5e26dad7f3df00dc8d9cb8221edd5997f1e5677847cb944eabad95a18485c` |
