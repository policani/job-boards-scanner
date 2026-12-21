# Product Improvement Plan

Last updated: 2026-12-20.

## Shipped in the public scanner

- Duplicate rows are grouped where the scanner can verify one opening. The result keeps alternate links and distinguishes separate requisitions.
- Posting age stays tied to the board's date. Newly seen older jobs and employer edits have their own labels.
- **Read** opens the captured job description and match evidence in the scanner. **Copy job brief** supports handing off one job. The CSV supports handing off a shortlist.
- The job reader shows the last observed Greenhouse listing and can check the current employer board. A confirmed alternate can keep a grouped job actionable. An incomplete response leaves availability unverified.

## Maintenance

- Review real job-search sessions for missed matches, false duplicate groups, stale links, and repeated cases where the reader lacks a description.
- Consider a listing check for another provider when its public endpoint can distinguish a complete listing from an unavailable or partial response.
- Keep checks in the browser against public sources. Application follow-up, resume history, and form submission belong in downstream tools.
