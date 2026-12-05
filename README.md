# Job Boards Scanner

Job Boards Scanner turns a scattered job search into a ranked shortlist. It checks more than 38,000 hiring sources across 14 platforms, from employer career boards on Greenhouse, Lever, Ashby, SmartRecruiters, Workable and ADP to remote-job feeds, covering close to half a million open roles, and scores each role against what you're looking for.

Every source is an employer's own careers board or an open job feed, so there is no job-board account or password, and Apply goes straight to the employer. Turn on Continuous Scan and it keeps checking in the background during the hours you choose, chiming when a new strong match appears, so you hear about a role within about an hour of its posting. Export the list to CSV and hand it to any AI assistant along with your resume to rank fit and tailor applications in one pass.

It runs in your browser: no account, no backend, no API key, and no hosted database.

[![Job Boards Scanner mid-scan in dark mode: postings flowing through each filter into piles of what each check removed, with the progress bar and totals for boards checked, boards per minute, Main candidates and time left, then the Main Candidates list](screenshots/scan-dashboard.png)](https://policani.net/job-boards-scanner.html)

Run it in your browser at [policani.net/job-boards-scanner.html](https://policani.net/job-boards-scanner.html), or download `job-boards-scanner.html` and open it locally.

## Screenshots

**Ranked matches.** Main Candidates list each job's match score, age, company and source, location, posted salary, and why it scored: what it earned and what it missed. A job from a remote-job feed credits the feed with a link.

![Main Candidates table: seven ranked remote Program, Product and Project Manager roles with match score, age, company, location, salary, matched-title and seniority signals, risk flags and Apply links](screenshots/main-candidates.png)

**Settings that explain themselves.** Configuration walks through setup in order: what you're looking for, what to rule out, then where and how to scan. Each list sets its own points.

![Configuration tab: Role match lists for primary titles, related titles, seniority words and body evidence, each with points for a match, above the Main and Review score thresholds](screenshots/configuration.png)

**Every scan, accounted for.** The Analytics tab sums up the latest scan: what was checked, what matched and what was set aside, why jobs were screened out, board health, and the boards that produced the most matches.

![Analytics tab after a scan: checked, matched and set-aside totals in three cards, bars for why jobs were screened out and for board health, and a table of the boards that produced the most matches](screenshots/analytics.png)

## Who It Is For

- Job seekers tracking specific roles across many target companies.
- People who want a more precise alternative to generic job alerts.
- Career coaches or mentors helping someone review opportunities.
- Searchers who care about title fit, remote/hybrid/onsite fit, salary range, posting age, and evidence in the job description.

It is not an auto-apply tool, recruiting outreach tool, candidate database, or applicant tracking system.

## What Job Seekers Can Search

The job boards scanner is most useful when employers publish jobs through common applicant tracking systems. These systems power many public careers pages, especially at technology companies, software companies, venture-backed startups, remote-first companies, SaaS businesses, and larger organizations with structured recruiting teams.

The app can fetch postings from public job-board endpoints for:

- Greenhouse
- Lever
- Ashby
- SmartRecruiters
- Recruitee
- Workable
- Breezy HR
- BambooHR
- Personio
- Rippling
- ADP Workforce Now (applying asks for a one-time code by email or text)
- Himalayas, when its public search endpoint is available
- Remotive (remote-job aggregator; one request reads its whole public feed, which lists jobs 24 hours after posting)
- Arbeitnow (remote-job board aggregator; scans many companies)
- Jobicy (remote-job aggregator; scans many companies)

The public scanner and the personal build share one catalog of 38,472 default sources, including 38,468 employer job boards worldwide. Your location and other filters apply to postings from those boards. Scan time depends on your connection and how quickly each board answers. For a faster, focused search, replace the source list with the companies you care about.

## Source Catalog

The original public catalog used the [LastRound AI ATS Company Directory](https://lastroundai.com/blog/salary-transparency-study-2026) (August 2026, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)). Its boards were checked for US postings or a US office.

The November 29 expansion adds 27,970 employer board identifiers across seven supported platforms. The snapshot counts reflect what each publisher observed at the time. The import keeps provider and board identifiers, preserves provider-specific casing, deduplicates boards, and skips previously retired sources.

- 10,846 from the November 16 [StoreSignal ATS job boards directory](https://github.com/storesignalhq/ats-job-boards), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
- 14,621 from the November 28 [Stapply Data](https://data.stapply.ai/) tenant status snapshot, [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/), with open jobs on the selected boards.
- 135 from [moonie0201's ATS Directory](https://github.com/moonie0201/ats-directory), CC0 1.0, after filtering to boards marked live and compatible with the scanner.
- 2,368 from the November 5 [Latmay ATS Career Page URLs](https://huggingface.co/datasets/latmay/ats-career-page-urls), CC BY 4.0, cross-checked against the [company-dataset board export](https://github.com/pa-nuzz/company-dataset/tree/8304904b7cdcca7ef1dccd3694da48c483b47f77/data/output).

The December 4 ADP addition adds 2,119 ADP Workforce Now career centers with open jobs in the December 4 [Stapply Data](https://data.stapply.ai/) tenant status snapshot, [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/).

The December 1 Rippling addition adds 1,564 Rippling boards, each checked that day for open jobs in the United States or open to remote work. The board names come from the [career-ops](https://github.com/career-ops-hq/career-ops) Rippling board list (MIT) and from Rippling careers-page addresses in the [Internet Archive](https://web.archive.org/) index.

## What It Does

- Filters by posting age, work arrangement, country, metro area, required working hours (US time zones), selected salary amount, posted salary range, title keywords, body evidence, and exclusions.
- Salary: a posted range is suppressed only when its maximum is below the selected minimum; a range that reaches or exceeds the minimum passes. Postings without a salary are kept unless a posted range is required.
- Routes jobs into Main Candidates, Review Queue, and screened-out diagnostics.
- Shows a live dashboard during each scan: every posting flowing through your filters and the check that removed it, with totals for boards checked, boards per minute, Main candidates and time left. Analytics adds what's left to check, what it's likely to add, and each platform's status. The Analytics tab sums up each scan and lists every board that could not be read, grouped by cause.
- Paces requests to each platform's rate limits and each feed's published API terms, and with Continuous Scan on, carries rate-limited boards into the next scan instead of waiting on them.
- Exports Main and Review results to CSV.
- Saves settings only in your browser's local storage.

## How To Use

1. Open `job-boards-scanner.html` in a modern desktop browser. It opens on **Search**, ready to run: a first visit starts with the Technology Program Management example as your default profile. **Configuration** opens instead only when your profile has no titles to search for. Use **Theme** in the toolbar to choose Classic Day, Classic Night, Warm Gray, Charcoal, Charcoal Inverse, Ice Blue, or Electric Cyan. Charcoal Inverse swaps Charcoal's page and panels: a lighter page around darker cards, so the scan animation and tables sit on the darkest surface. Your browser remembers the choice.
2. Open **Configuration** with the gear icon in the tabs, left of the envelope (**Feedback**). Settings are grouped in the order you set them up:
   - **Search profile** is one menu at the top. Your settings are kept as your default profile automatically. The menu lists your profiles, then example profiles by role family. Choosing one switches to it right away. The first time you choose an example, the scanner makes your own copy of it, keeping your location, salary, Posted within, scan hours and sources; after that the example opens your copy, so you can switch back and forth without losing edits. **Back to default** returns to the profile that opens by default. **Save as new…** saves the current settings under a new name. **More** holds **Open this profile by default**, **Rename…** and **Delete this profile** (for an example, **Start this example over**). Titles, scoring, filters, sources and scan settings save to the active profile.
   - **What you're looking for** (scores jobs):
     - **Role match**: primary and related titles, seniority words, and body evidence. Add at least one primary or related title; the scanner will not run without one. Each list has its own **points** box: what a match is worth.
     - **Scoring**: the Main candidate score and Review queue score, as percentages. **Reset scoring to defaults** restores the default points and scores.
   - **What to rule out** (screens jobs out): **Where & when** (posting age, work arrangement, country, metro area, working hours), **Salary** (salary minimum), and **Hard stops** (excluded titles, phrases and employers).
   - **Where and how to scan**:
     - **Sources**: a summary of the source list, with a switch for each platform (Greenhouse, Lever, Workable and so on) and its board count, grouped by what applying takes: no sign-in, a one-time code, or an account, with job feeds on their own. Switch a platform off to skip its boards without removing them from the list; the switches save with your profile. Use **Edit list** to change the list itself.
     - **Scanning**: **Maximum parallel connections** caps how many boards your browser checks at once (1 to 32, default 16). The scanner tunes the actual number while it runs. Lower the maximum on a slow, shared or VPN connection, or on a phone or older laptop. **Continuous Scan hours** set when Continuous Scan may repeat.

   Type a keyword and press Enter to add it, or paste several lines at once. Settings save automatically in your browser.
3. Click **Run Search**. The scanner switches to the Search view. A dashboard follows the scan. **Every posting the scan reads, and where it stops** shows postings flowing left to right through your date range, hard stops, location and salary, and score, with a pile under each check for the postings it removed, so you can see which filter does the work. Under it sit the progress bar and six totals: **Boards checked, all time** and **Jobs checked, all time** (the boards checked and the job postings read from them in this browser, kept after closing it and restarting), **Boards per minute**, **Boards per hour** (the last 60 minutes, or the pace so far in your first hour), **Main candidates total** and **Time to next scan** under Continuous Scan. Each has a small trend line: boards and jobs checked per day for the last 30 days, and the others since the scan started. Main Candidates comes next, so new matches show without scrolling, then the Review Queue. The **Analytics** tab opens with the live scan's status: **What's left** says how many boards remain, which platforms are still checking or waiting on a site, and how many more Main candidates the rest of the scan is likely to add; each of its 100 dots is 1% of the scan's boards. **Platforms** gives each platform's status in words (checking, waiting, slowed, held for the next scan) with boards left and Main candidates found, and finished platforms share one line. Below those, Analytics summarizes the latest scan in three groups (what was checked, what matched, what was set aside), then why jobs were screened out, board health, the most productive boards, every board that could not be read (grouped by cause, with each board's error), near misses, and the Run Log text. If a required setting is missing, it opens Configuration at that setting instead.
4. Review Main Candidates and Review Queue.
5. Click **Export** if you want to work the list elsewhere. It downloads a CSV file. The file lists Main Candidates, then Review close matches, then other roles, with a **List** column naming each. Jobs you marked **Done** are left out.

Profiles are stored in the browser for the address or local file you use. The hosted scanner and a downloaded file each have their own settings. Sound Alerts and Done marks are shared across profiles within that copy. After switching profiles, run a search to refresh the results. Profiles switch only while no scan is running.

To keep a copy outside the browser, click **Back up to file…** at the right of **Search profile**. Chrome and Edge open your system's Save dialog (File Explorer on Windows, Finder on a Mac) so you can choose a folder such as Documents; other browsers save it the way they save any download. The file holds every saved profile and your Done marks. **Restore from file…** brings them back in this browser or another one. It only adds: profiles come in as new entries (a matching profile is skipped, and a different one with the same name gets a number), and Done marks merge with the ones you have. The default profile can't be deleted.

### Continuous Scan, sound alerts and done jobs

- **Posted within** also sits in the toolbar, left of **Run Search**. It is the same setting as the one in Configuration, so changing either one changes both. Choices run from 1 hour to 30 days, including 18 hours.
- The buttons show what is running. **Run Search** reads **Starting…** with a moving bar along its bottom edge until the first board answers, then **Searching…** with a pulsing dot. **Continuous Scan** and **Sound Alerts** are switches: a hollow dot and **Off**, or solid green with **On**. **Stop** turns solid orange while there is a scan to stop, and reads **Stopping…** with the same moving bar while the scan wraps up. When **Run Search** can be pressed again, a green ring pulses out from it twice.
- Turning **Continuous Scan** on runs the current search immediately with your **Posted within** window, at any time of day, then starts the next scan 30 seconds after each one finishes, and never sooner than 15 minutes after the previous one started, so a short source list does not ask the same boards for jobs every minute. It repeats only during your **Continuous Scan hours** (Configuration > Scanning, by your computer's clock; 7 AM to 5 PM by default), so a scanner left running never keeps scanning overnight by accident. Outside those hours it waits for the next start time, every day, until you turn it off; a scan still running at the end time finishes. Choose the same start and end time to scan around the clock, or an end before the start to scan overnight. **Run Search** can start a full scan at any time.
- Each repeat checks only jobs posted since the previous scan started (at least the last hour, plus the previous scan's length), so a job posted between two scans is never missed.
- **Sound Alerts** is on by default, and the scanner remembers if you turn it off. Browsers play sound only after you click or press a key on the page, so your first click (Run Search, Continuous Scan or anywhere else) lets alerts play. Until then the button reads **Sound Alerts: Click page** in amber, so a scanner that reopened with Continuous Scan on, or was reloaded, doesn't look ready to chime when it can't. Only new **Main Candidates** chime, at most once every 10 seconds; the Review Queue never chimes. A job counts as new the first time this browser lists it as a Main Candidate in 31 days, so jobs found again after a reload stay quiet. Turning alerts on plays a test chime. Each alert chimes twice. The Main Candidates table marks each new match and shows the total, including with sound off.
- **Main Candidates** and the **Review Queue** stay visible together, and every search adds to them instead of starting over: Run Search, Continuous Scan repeats and a search after Stop all keep earlier results. A job found again (same company, title and location) updates its existing listing instead of appearing twice, and listed ages keep counting up. Changing your Configuration settings starts the lists over, and the Run Log says so. Found jobs also survive a page reload: they stay until you close the tab, the same as Done marks.
- The **Review Queue** lists jobs below the Main candidate score, and jobs that score as Main candidates but don't say they hire in the US (for example, a job labeled only "Remote"). Under the default Match sort, jobs whose title matched your Primary or Related titles list first, then jobs whose title is on neither list but whose description matched your Body evidence phrases. Between Main Candidates and the Review Queue, **Titles to sort** shows words that recur in 8 or more of those other titles, each with **Add to Related titles** and **Exclude** buttons: adding one scores roles like those as matches, and excluding one screens them out. Both change your Configuration, and the next search rescans your full **Posted within** window (even during Continuous Scan) because the settings changed. Done marks stay.
- Under each Review score, one short line says how far it is from Main ("10 short of Main"), or **Main score, held** when a Main-scoring job doesn't say it hires in the US or where it is based. The **Why** column shows the score's pieces in the same order on every row: title (Primary, Related or **No title match**), seniority word, Body evidence found (for example **Evidence 2/3**), and posted pay when you set a salary minimum. Green pieces scored; dashed gray ones were missed, and hovering one shows how many points it cost. **Pay not posted** is plain gray: a job with no posted pay is scored without the salary points, so missing pay neither helps nor hurts it. Amber tags say what holds a job out of Main, such as **US hiring not stated** or **Location unclear**. To score roles like a recurring title, use **Titles to sort** above the Review Queue.
- **Salary** shows the posted range, or **Not posted**. Pay is read from the board's own pay field first (Greenhouse, Lever, SmartRecruiters, Ashby, Rippling, Breezy, Recruitee and the job feeds), then from the description: ranges with any kind of dash ("$150,000 – $200,000", "$150K-$200K"), "between ... and ...", a single figure next to pay words ("annual salary of $120,000", "up to $177,000") and hourly pay, converted to a yearly figure at 2,080 hours. Funding, revenue, budgets, benefits and stipends are not read as pay, and neither are amounts in other currencies. Hover a salary to see where it came from. Analytics shows how many listed jobs have pay and where it was found, and the export has a **Pay Source** column.
- Tick **Done** on a job you have finished with, whether you applied or passed on it. It turns gray and moves below the jobs you have not marked, so new matches always list above it. **Hide done jobs** removes marked jobs from view. Marks are kept in your browser on this computer, across restarts, and are never uploaded or written to a file. Each mark is kept 60 days: **Posted within** reaches back at most 30 days, so an older mark could only match a job reposted under the same company, title and place, and 60 days covers a repost after the first posting ages out.
- Under Continuous Scan, a straggler never holds back the platforms that finished. Once one platform has finished its pass and the scan has run 15 minutes, every platform with 30 or more boards left continues in the next scan at the board where it stopped, and the finished platforms start over about 30 seconds later. Each platform works through its own boards at its own pace across scans, and each board is checked at most once per pass and never sooner than 15 minutes after its last check. A platform that keeps turning requests away also carries over. Each board looks back to its own last check, so nothing posted in between is missed. Because a scan can end before every board is checked, the progress bar under Continuous Scan shows coverage instead: how many of your boards were checked in the last hour (job feeds left out, since their terms allow fewer checks), and **What's left** on Analytics colors one dot per 1% of your boards the same way. The browser remembers when each board was checked, so a reloaded or reopened scanner keeps counting the boards it checked before. In the first hour after this browser first runs the scanner, the bar reads **Checked since** and the time it started (for example **Checked since 2:14 PM**), because it has no record of the hour before. With Continuous Scan off, the bar shows the current scan's progress as before.
- Job feeds that cover many companies are checked only as often as their API terms allow: Remotive at most every 6 hours (its terms allow 4 requests a day), Himalayas every 2 hours (its data refreshes every hour or two), Jobicy once an hour away from the top of the hour, and Arbeitnow once an hour. A scan skips a feed that is not due instead of waiting for it, and the Run Log names it with its next time. These limits hold across a reload or a browser restart. Remotive and Jobicy publish jobs a while after posting (24 and 3 hours), so their checks look back that much further. Rows from these feeds credit the feed with a link to its listing.
- A scan uses the settings it started with. A title, exclusion or other setting changed during a scan applies from the next scan; there is no need to reload the page. Stop and click **Run Search** to use it now, or, with Continuous Scan on, the next repeat picks it up and rescans the full Posted within window.
- Turning **Continuous Scan** off cancels future scans and lets the current one finish. **Stop** ends both the current scan and Continuous Scan. Keep the scanner tab open and awake while it runs. Browser sleeping tabs and device sleep can delay the next scan.

### Source format examples

```text
greenhouse|company-slug
ashby|company-slug
lever|company-slug
recruitee|company-slug
smartrecruiters|CompanySlug
adp|career-center-id|Company
himalayas|keyword-search
```

## Source Health and Errors

Some source issues are normal. Companies rename boards, close public endpoints, block browser-origin requests, or rate-limit traffic.

Those expected issues do not invalidate the roles fetched from working sources. The **Analytics** tab lists them under **Boards that could not be read**, grouped by cause (missing or renamed board, blocked or unavailable, rate limited, timed out), with each board and its error.

Raw run errors are different. They usually mean the app hit an unhandled response shape or bug. A public release should show zero raw run errors in a representative scan.

Before the catalog expansion, the November 27, 2026 check found postings on 6,709 of 6,815 employer boards. Another 48 were empty and 58 were unavailable. Boards that are down or empty stay listed because they often come back.

## Updates

**December 5, 2026 (Check times survive a restart).** The scanner now remembers when it checked each board, in this browser, for 6 hours. Before, a reload or a browser restart forgot every check, and two things went wrong. The Continuous Scan progress bar started over from 0, so it reported thousands of boards as not checked in the last hour when they had been checked minutes before the restart. The job feeds also looked new, so Remotive, Himalayas, Jobicy and Arbeitnow were asked again right away, sooner than their API terms allow. Both now carry over. In the first hour after this browser first runs the scanner, the bar reads **Checked since** and the start time instead of **Checked in the last hour**. Each board's look-back for new jobs still starts from the scanner tab's own checks, so a reopened scanner's first scan covers your full **Posted within** window as before.

**December 4, 2026 (ADP, and platforms grouped by what applying takes).** The scanner now reads ADP Workforce Now career centers: 2,119 employers with open jobs, from the Stapply Data snapshot of December 4. Each center's list gives the title, place, date and pay; the description is read only for jobs inside **Posted within** whose titles match. ADP's application asks for your name, email and phone and sends a one-time code, with no password. **Configuration > Sources** now groups the platform switches by what applying takes: **No sign-in to apply**, **One-time code to apply**, **Account needed to apply**, and job feeds, whose postings link to each employer's own application. A group shows only when the source list has a platform in it.

**December 4, 2026 (Greenhouse links stay on Greenhouse).** Some employers point their Greenhouse jobs at their own careers site, such as skillsoft.com, where the application is the employer's own copy of the form. Those jobs now link to the application form Greenhouse hosts (`job-boards.greenhouse.io/embed/job_app`), with the full posting and the standard Greenhouse form, so browser tools that fill Greenhouse forms work there. Jobs already linked to greenhouse.io keep their link.

**December 4, 2026 (Steady pacing).** A platform that turns requests away is now held to a steady pace instead of speeding back up until it is refused again. The scanner remembers the rate that drew the refusal and runs that platform at 80% of it, easing up from 60% right after a refusal. It speeds up by time without refusals, not by the number of answers, so a platform held back is no longer stuck crawling. The remembered rate lasts 7 days in your browser, so later scans start at the steady pace without probing, and it rises 15% after 20 minutes without refusals. Against a simulated site allowing one request a second, the old pacing drew 13 refusals in 4 minutes and showed Slowed or Waiting almost the whole time. The new pacing, once it had learned the limit, drew none and showed Checking the whole time. Analytics adds **Site pacing**: each platform's pace and its refusals this scan and today.

**December 4, 2026 (Excluded employers).** **Hard stops** has a third list, **Excluded employers**, that removes every job from the employers you add, whatever the title or description. It matches whole words in the employer name, ignoring capitalization, punctuation and endings like Inc or LLC, so **Amazon** also removes Amazon Web Services and **Meta** leaves Metaview alone. It also matches a board's own name, so **Palo Alto Networks** removes jobs from the paloaltonetworks board. Removed jobs count in the dashboard's **Your hard stops** pile and in Analytics as **Employer exclude**. The two all-time totals now say **per day** above their lines, since each line shows one point per day and today's point keeps rising until midnight.

**December 3, 2026 (Unposted pay is neutral).** A job that doesn't post pay is now scored without the salary points instead of losing them, so it is no longer capped below a job that posts pay. A posted range that meets your minimum still earns the points, and one below it is still screened out. In the Review Queue, **Pay not posted** shows as plain gray rather than as a missed piece.

**December 3, 2026 (Clearer Review rows, more posted pay found).** The Review Queue's paragraph under each score is replaced by one line ("10 short of Main" or "Main score, held"), and the Signals and Risks columns are now one **Why** column: the score's pieces in a fixed order, green when earned, dashed gray when missed (hover for the points it cost), amber for what holds a job out of Main. The Confidence label is no longer shown in the table; it stays in the export. The scanner now reads the pay fields that Greenhouse, Lever and SmartRecruiters keep apart from the description, which it had missed, so many jobs that showed salary unknown now show their range and earn the salary points. Description reading also catches en-dash ranges, single figures ("salary of $120,000", "up to $177,000") and hourly pay, and no longer mistakes headcounts, budgets or funding for salary; some ranges it misread before (for example "$44,000 - $601,000") now read correctly. A job whose newly found pay is below your salary minimum is now screened out, as the salary setting intends. Analytics adds **Pay found, Main + Review**, and the export a **Pay Source** column.

**December 3, 2026 (Six totals, platform switches, Charcoal Inverse, no stragglers).** **Configuration** and **Feedback** are now icons at the end of the tabs: a gear and an envelope. The dashboard now shows six totals in one row: **Boards checked, all time**, **Jobs checked, all time**, **Boards per minute**, **Boards per hour**, **Main candidates total** and **Time to next scan**, each with a trend line. Configuration > Sources has a switch for each platform, so you can skip one without editing the list. **Export CSV** is now **Export**. A new **Charcoal Inverse** theme puts darker cards on a lighter page. The theme you pick now applies as the page opens, before anything shows. A profile whose board list is built from the default list is now saved as its changes (the boards you removed and the ones you added), so a full catalog no longer fills the browser's storage, and a default board you delete stays deleted. **Sound Alerts** reads **Click page** in amber until the browser lets the tab play sound, instead of saying On while it can't chime. Under Continuous Scan, a platform still working when another has finished no longer keeps the finished ones idle: after 15 minutes its remaining boards continue in the next scan and the finished platforms start over, and the progress bar shows how many boards were checked in the last hour instead of a per-scan percentage. Scans start at least 15 minutes apart. Done marks are kept 60 days.

**December 2, 2026 (Trend lines, button states and a smoother long scan).** Each of the four totals (boards checked, boards per minute, Main candidates, time left) now has a small line on its right showing how it has moved since the scan started. **Run Search** shows **Starting…** and **Stop** shows **Stopping…**, each with a moving bar, and **Run Search** pulses green when it is ready again, so you can tell when the buttons respond. Long scans stay smoother: the page no longer re-checks every screened-out posting for duplicates each second, and the result tables redraw only when they change. Before, a scan that had screened out tens of thousands of postings held the page for about half a second every second.

**December 2, 2026 (Main Candidates moves up).** The progress bar and the four totals now sit inside the filter-flow card, and the flow is shorter, so Main Candidates appears right under it and new matches show without scrolling on a typical laptop screen. **What's left** and **Platforms** moved to the top of the Analytics tab, so the Search tab is the flow, Main Candidates and the Review Queue. What's left marks checked boards in green, and signal and risk tags wrap inside rounded rectangles instead of pills.

**December 2, 2026 (A dashboard that stays useful for the whole scan, and dark mode).** The scan dashboard was rebuilt around what keeps changing after the first few minutes, when most platforms are done and the live connection view had gone quiet. It now shows every posting flowing through your filters, with a pile under each check for what it removed, then **What's left** (boards remaining, what they're likely to add, and one dot per 1% of the scan's boards) beside a compact **Platforms** table, then four totals. The separate row of totals under the dashboard is gone; Main Candidates and the Review Queue now sit in cards that match the dashboard. This release also introduced the original light and dark themes.

**December 2, 2026 (Continuous Scan comes back on).** If the browser restarts or closes while Continuous Scan is on, it turns back on by itself when the scanner reopens within 15 minutes, and its first scan rebuilds the results. If the scanner is still open and scanning in another tab, that tab keeps the job and the new one waits. Turn Continuous Scan off before closing the tab if you don't want it to come back on.

**December 2, 2026 (New boards reach saved profiles).** Boards added to the catalog now reach saved search profiles. Before, only settings from before profiles existed picked them up, so a profile saved before December 1 never got the 1,564 Rippling boards. A profile picks up new boards when its list was built from the catalog, meaning it holds at least half the catalog's boards. A short list of your own stays as you made it, and boards you deleted on purpose are not added back. Because the list changes, the first scan after this update starts fresh rather than adding to earlier results.

**December 2, 2026 (Configuration order).** Configuration now runs in the order its settings build on each other: **What you're looking for** (Role match), **What to rule out** (Hard stops, Where & when, Salary), **How jobs are sorted** (Scoring), then **Where and how to scan** (Sources, Scanning). Scoring used to come before Salary, though a job's score includes the salary points set there. Hard stops now sit right after Role match, since they are its opposite: the titles and phrases you don't want.

**December 2, 2026 (Jobs abroad stay out of US searches).** With **Country** set to United States, jobs whose location ends in another country's code or name are now screened out, such as "Bengaluru, Karnataka, in" (SmartRecruiters), "São Paulo, BR" (Lever) or "Kyiv, Ukraine". Before, a country code that matched a US state code read as that state: "in" became Indiana and Lever's "CA" for Canada became California. Other country codes and names were left as unverified, so those jobs reached the Review Queue and, at times, Main Candidates. The scanner also recognizes major cities and regions abroad, so "Hong Kong", "Brisbane, QLD", "Medellin, CO", "Baku, AZ", "Jakarta, Jakarta, ID" and "Israel, Israel, IL" no longer read as US places, while "Dublin, CA" and "Vienna, VA" still do. A country named anywhere in the location counts too, as in "Remote (Greece-based only)". "New Mexico" spelled out no longer reads as Mexico. US searches also set aside postings written for another market: descriptions mostly in another language, and titles marked "(m/w/d)" or "(H/F)". Two-letter state codes still read as states ("Austin, TX", "Remote, IN"), and a job listed in both a US city and a city abroad is kept. Results restored when you reload the scanner tab are checked again against these rules.

**December 2, 2026 (Search profile bar).** **Search profiles** is now one row: a single menu of your profiles and the examples, which switches as soon as you choose, plus **Back to default**, **Save as new…**, **More**, and the backup buttons. Existing settings become your default profile automatically, and examples keep your copy of them so you can switch back and forth. The scanner now always opens on **Search** when your profile has titles, first visit included.

**December 1, 2026 (Rippling).** The scanner now reads Rippling job boards, and the catalog adds 1,564 of them. Rippling's job list carries no posting dates, so the scanner opens each job's own page for its date, description and posted pay, and remembers those dates while the scanner tab stays open. Later scans open only new jobs. A board's first scan reads up to 60 job pages, title matches first. Its remaining jobs get dated in the following scans. Each job's remote, hybrid or on-site label comes from Rippling itself. At most three Rippling boards are read at once.

**December 1, 2026 (SmartRecruiters and Workable accuracy).** SmartRecruiters boards were read only to their 100 newest postings; the scanner now reads every page still inside Posted within (up to 2,000 postings a board). SmartRecruiters descriptions are read again: SmartRecruiters had moved them, so description evidence, salaries and remote wording on SmartRecruiters jobs were going unseen. Up to 150 descriptions a board are fetched, four at a time, postings with matching titles first, so boards that post hundreds of store or shift jobs a day stay quick. A SmartRecruiters job marked remote or hybrid by the employer is now read that way even when it names a home city; before, the city made it read as on-site. Workable's remote flag is now read wherever Workable places it, so remote Workable jobs no longer read as on-site or unclear. Main Candidates and the Review Queue now open sorted by Age, newest first, with the best match first among jobs of the same age; click any column header to sort another way.

**December 1, 2026 (Workable pacing and the scan chart).** Workable boards now start one every 1.1 seconds, at most four at once, which keeps the scanner under Workable's request limit instead of finding that limit by being refused. If a platform still refuses every request for about three minutes during Continuous Scan, its remaining boards continue in the next scan where they were left; they are no longer counted as refused. The **Last 10 minutes** chart now keeps its history when a new scan starts and draws a dashed line where each scan began. The connections view no longer freezes after the tab was hidden or busy.

**December 1, 2026 (Backup files).** **Search profiles** now has **Save backup file…** and **Restore from backup file…**. A backup holds every saved profile and your Done marks in one file, saved to a folder you choose, so clearing browser data or moving to another computer no longer loses the settings you built. Restoring never replaces or deletes anything. If you hadn't saved a profile yet, your current settings are kept as **Settings before restore**, and the backup's default profile opens.

**December 1, 2026 (Posted within in the toolbar).** **Posted within** now also appears in the toolbar, left of **Run Search**, so you can change the age window without opening Configuration. Both menus are one setting: a change in either shows in the other and is saved the same way. A new **18 hours** choice sits between 12 hours and 1 day. The header no longer shows a line asking you to click so sound can play, which kept it from staying one thin row; your first click or key press on the page still lets Sound Alerts play. On narrower desktop windows the header hides the **Job Boards Scanner** title, then the toolbar's **Posted within** label, so the tabs stay beside the title area and the buttons stay on one row.

**November 30, 2026 (Done marks are remembered).** Jobs you mark **Done** now stay marked in your browser on your own computer, across tabs, browser restarts and reboots, and the **Hide done jobs** choice is remembered too. Marks are saved only in your browser's local storage: nothing is uploaded or written to a file. Marks made in an open tab before this update carry over, and marking a job in one scanner tab updates any other open scanner tab. Clearing this site's data in your browser removes them.

**November 30, 2026 (Ashby pay ranges and a smoother scan).** Ashby postings now show their posted pay range; before, the range was missed and showed as unknown, so the salary minimum could not use it. Hourly and monthly ranges are converted to a yearly figure. Scans also stay smoother: descriptions are no longer processed for postings outside your **Posted within** window, which the scan sets aside on their date alone, so the live view no longer freezes for up to a second at a time and more boards are checked per minute.

**November 30, 2026 (Cleaner layout).** The header is one thin row: title, tabs and buttons, with the settings summary line gone. On the Search tab, the totals row now sits right below the scan dashboard, next to the results it counts. The Analytics tab is rebuilt around three groups (checked, matched, set aside) with aligned numbers and light color: blue for coverage, green for matches, amber for what was set aside, red only for errors. Screened-out reasons and board health show as bars, and the most productive boards as a table. Configuration now runs in setup order: **What you're looking for** (Role match, Scoring), **What to rule out** (Where & when, Salary, Hard stops), then **Where and how to scan** (Sources, and a new **Scanning** section holding the connection maximum and Continuous Scan hours). Turning **Continuous Scan** on now always starts a scan right away, even outside your scan hours; the hours only keep it from repeating, so it never keeps scanning overnight by accident.

**November 30, 2026 (Continuous Scan).** **Continuous Hourly Scan** is now **Continuous Scan**. Instead of waiting for the top of the hour, the next scan starts 30 seconds after the previous one finishes, during daily **Continuous Scan hours** you set in Configuration > Sources (7 AM to 5 PM by default, by your computer's clock). Outside those hours it waits for the next start time. Each repeat still checks only jobs posted since the previous scan started, so the first scan of the morning covers the night. The Today panel shows the next start time.

**November 30, 2026 (Dashboard layout).** The live view of boards being checked now sits beside the 10-minute chart, and **From boards to matches**, **Platforms** and **Today** share the full width below them. The status lines under the title are gone; the Today panel already shows the next scan. A line still appears there when you need to act, such as clicking the page so Sound Alerts can play.

**November 30, 2026 (No idle tail; feed terms).** Under Continuous Scan, a platform that rate-limits (usually Workable) no longer keeps a scan running for 20 minutes on one connection: its remaining boards continue in the next scan, starting where it stopped, and each board looks back to its own last check. Remotive, Himalayas, Jobicy and Arbeitnow are checked only as often as their API terms allow; a scan skips a feed that is not due instead of waiting. Remotive now takes one request instead of up to 12, and rows from these feeds credit the feed with a link. The header and progress bar are more compact. The totals row (boards checked, in date range, title hits, **Main candidates**, **Review queue**) moved to the top of the Search tab, and source issues moved to the Analytics tab as an itemized list grouped by cause.

**November 30, 2026 (Cleaner Search page).** The Run Report and the Run Log text moved to a new **Analytics** tab, so the Search page holds the dashboard, the live view and your results. Sections you open in the Run Report stay open while a scan updates it. The Source Links card is gone, and so are Workday (link-only) and The Muse, whose public job feed now blocks automated requests; saved source lists drop their lines on load. In a US search, a job that doesn't say where it hires, such as one labeled only "Remote," is no longer screened out: it can reach the Review Queue, marked **US eligibility unverified**, but not Main Candidates. Jobs based in another country are still screened out. The header line now says when **Only show jobs with a posted salary range** is on. **Titles to sort** shows only words found in 8 or more titles. The Today panel lists every scan, newest first, and older scans run off the bottom of the card. Sound Alerts chime twice, a little louder.

**November 30, 2026 (Platforms spread evenly).** Each job-board platform's boards form their own line, and all of them run side by side from the start of a scan. The next board now always goes to the platform furthest through the smallest share of its boards, so a large or slow platform such as Workable starts in the first seconds and stays spread across the whole scan instead of collecting at the end. Each platform's own boards still go in list order.

**November 30, 2026 (Lighter Workable checks).** Workable boards now download their job list without descriptions first, about 5 KB instead of up to several hundred KB, and download descriptions only when a posting falls inside your **Posted within** window. Most Workable boards now cost one small, quick request, which shortens the long Workable stretch near the end of large scans and keeps the page more responsive. Results are the same as before.

**November 30, 2026 (Pacing instead of one connection).** A platform that refuses requests is now paced instead of being cut to a single connection. Refusals usually mean too many requests per minute, so the scanner spaces that platform's requests to about 60% of the rate that drew the refusal and keeps at least two connections, so slow answers (Workable boards often take three seconds or more) no longer hold it far below what the platform allows. The spacing relaxes a little with every answer. Idle rows in the live view show the pacing, for example **spacing requests after refusals: Workable 1 every 0.8s**.

**November 30, 2026 (One Review Queue).** Results are back to two lists, **Main Candidates** and the **Review Queue**. Title matches still list first in the Review Queue under the default Match sort, so they are not buried among roles found on descriptions alone. The **Titles to sort** panel, with its **Add to Related titles** and **Exclude** buttons, now sits between the two lists.

**November 30, 2026 (Faster end of long scans).** The last stretch of a long scan no longer crawls on one or two connections. A platform cut back after refusals now climbs back up even when its large boards answer slowly, and after two minutes without a refusal it stops holding back at the level that caused trouble. A platform that falls more than 10 points behind the scan's overall progress gets its next boards ahead of list order, so a slow platform keeps pace instead of being left for the end. When only one or two platforms have boards left, each may use up to half your maximum connections (at most 16) instead of 8. **Time left** now follows the slowest remaining platform near the end and says how many boards are left on it. The live view gives the idle reason once instead of on every idle row.

**November 30, 2026 (Refused boards wait instead of failing).** When a job-board platform turns requests away, its boards now wait and retry instead of being counted as unavailable after three quick tries. Each refusal in a row doubles that platform's pause, from 2 seconds up to a minute, and a board is retried up to six times, so a platform that allows only so many requests a minute is scanned completely, just more slowly. A network failure on a platform that has already answered during the scan now counts as a refusal too, because many platforms send refusals in a form the browser cannot read. If a platform refuses everything for about three minutes, its remaining boards are skipped for that scan and the Run Log says so; the next scan tries them again. The dashboard's Platforms panel now separates refused boards from boards not found, and idle rows in the live view name the platform that is paused or the platforms still left.

**November 30, 2026 (Dashboard layout, steadier connections).** Dashboard cards now fill their row: the speed chart and the boards-to-matches counts stretch to match the platform list, which no longer scrolls. Platforms show unavailable boards only when there are any, and Workday reads **links only** instead of counting as unavailable. The **Today** panel now says plainly whether a scan is running and whether another is planned, labels its midnight-to-midnight timeline, and lists today's scans with their start time, status, boards checked and new jobs. Connections stay fuller: page lag eases them off only when the page truly stutters, never below half your maximum, and they climb back faster; a quick "no such board" answer now counts as the platform keeping up. In the live view, idle rows say why they are idle, for example while the page catches up or when fewer boards are left than connections.

**November 30, 2026 (Scan dashboard).** The Run Log now opens with a dashboard, so a scan that runs all day shows what it is doing. Four tiles show elapsed time, time left, boards checked per minute (with the peak) and how long ago a board last answered; the dot pulses green while answers arrive and turns amber after 20 quiet seconds. Below them: a chart of the last 10 minutes of speed and connections in use; the count from boards checked to postings fetched, postings within your date range, title matches, Main candidates and Review, with how many were screened out; a progress bar for each job-board platform, with its share of unavailable boards and errors; and a **Today** panel with today's scans, boards checked, new Main and new Review jobs, the countdown to the next Continuous Hourly Scan and a timeline of the day's scans (green where one found a new Main candidate). Today's scans last for the browser tab, like found jobs. The dashboard refreshes once a second from counts the scan already keeps, so it does not slow the scan.

**November 30, 2026 (Faster long scans).** Long scans no longer slow themselves down. The page redrew its results and Run Log after nearly every board, which made the page lag, and the lag guard then cut connections to as few as 2. Results now redraw at most once a second during a scan, the Run Report every five seconds, and the Run Log in batches (it keeps the last 3,000 lines and follows new lines only while you are at the bottom). The lag guard no longer takes the total below 8 connections, or your maximum if it is lower. In the live view, rows without a board to check now read **idle** instead of holding an old result.

**November 30, 2026 (Review Queue sections and coaching).** The Review Queue now splits into close matches (title matched) and other roles with matching descriptions (title on neither list), so good title matches are never buried. Recurring title words from the second section can be added to Related titles or excluded with one click, and each Review row explains what it missed under its score. Export CSV has a new **List** column (Main, Review: close match, Review: other role) and leaves out jobs marked Done. After a settings change, the next search rescans the full Posted within window, including in hourly mode.

**November 30, 2026 (Sound Alerts on by default).** Sound Alerts now start on and remember when you turn them off. The first click on the page lets the browser play them, and the page says so if a chime is blocked. The test chime no longer delays the first real alert by 10 seconds. Only new Main Candidates chime. Marking a job **Done** keeps your place on the page. Main Candidates and the Review Queue now survive a page reload until you close the tab. Review Queue reasons now spell out the gap, for example "Scored 40%, Main needs 60%: title has no phrase from your Primary titles", instead of "no primary title".

**November 30, 2026 (Button states, kept results, Done).** The toolbar now shows what is on: **Run Search** reads **Searching…** while a scan runs, **Continuous Hourly Scan** and **Sound Alerts** are On/Off switches that turn solid green when on, and **Stop** turns solid while it can stop a scan. Every search now keeps and updates earlier Main Candidates and Review Queue results while your settings are unchanged, not only hourly repeats. A new **Done** box on each job, for jobs you applied to or passed on, grays it out and moves it below the others for as long as the tab stays open, with an option to hide done jobs.

**November 30, 2026 (Self-tuning connections, hourly repeats, feedback).** The connection count now tunes itself while a scan runs. Each job-board platform has its own limit: it starts at 2, grows while that platform answers quickly, halves and pauses for a second when the platform refuses requests, overloads or times out, and then probes upward slowly near the level that caused trouble. No platform gets more than 8 connections at once, the total stays under **Maximum parallel connections** (now 1 to 32, default 16), and the total eases off while the page itself lags. A board turned away is retried up to three times instead of being lost. The Run Log reports the connection mix every 30 seconds and the peak at the end. Hourly searches now repeat on the hour, check only about the last hour of postings after the first scan, and keep earlier results, updating a job found again instead of listing it twice. A new **Feedback** tab, beside **Search** and **Configuration**, sends bug reports, feature requests and questions through a form relay.

**November 30, 2026 (Parallel connections).** Configuration > Sources has a new **Parallel connections** setting: how many job boards your browser checks at once, from 1 to 16 (default 8). Every request goes from your own browser straight to the job board, so more connections finish sooner until the job boards start turning requests away or your computer slows down. Lower it if many boards come back unavailable, rate limited or timed out, on a slow, shared or VPN connection, or on a phone or older laptop; the Run Log suggests it when a run sees many timeouts or rate limits. Boards are still checked in list order, but no job-board platform gets more than half the connections at once: when one platform is full, the next free connection takes the next board on another platform, so a long run of one platform in the list no longer puts every request on one service.

**November 30, 2026 (US residency wording).** A posting that requires you to live in the United States now counts as US hiring evidence, so a job listed only as "Remote" is no longer marked "US hiring eligibility unverified" when its description says, for example, "must currently reside in the continental United States." Continental, contiguous, mainland and lower-48 wording all count. A requirement to live outside the US is still screened out.

**November 27, 2026 (Scoring you control).** Scores now come only from what you type. Each Role match list and the salary minimum has its own points box (defaults: Primary title 50, Related title 30, Seniority word 10, Body evidence 10 per phrase up to three, posted salary that meets your minimum 10). A job's score is the share of the available points it earns, and only lists you fill in count, so a primary title match alone scores 100% when titles are all you entered. The Main candidate score (default 60%) and Review queue score (default 30%) are editable in the new **Scoring** section. The built-in description signals tuned for management roles are gone, so the scanner works the same for any kind of job, from entry-level to executive. A first visit now opens on Configuration until at least one title is saved, and a search still cannot run without one.

**November 27, 2026 (Faster Greenhouse scans).** Greenhouse boards now download a light job list first and fetch full descriptions only for jobs inside your posting-age window. Boards with many fresh jobs still use the single full download. Results are unchanged; in a 600-board test the scan took 7 seconds instead of 25. If Greenhouse briefly refuses requests for coming too quickly, the scanner pauses, slows down, and retries instead of marking boards unavailable.

**November 27, 2026 (Live scan view).** The Run Log now shows a live animation beside the text log (stacked on narrow screens). Each row is one parallel connection, checking one board at a time, and left to right is response time on a labeled scale (0 to 8 seconds and over). A dot moves right while a board answers, then stops at the time it took and shows the outcome: a green check with the job count, a hollow circle for an empty board, an amber mark for an unavailable board, or a red cross for an error. Failed boards stay highlighted, and running totals sit under the animation. The text log now stays fast on long runs. With reduced motion turned on, the waiting pulse is off.

**November 27, 2026 (Working hours).** The time-zone setting is now called **Required working hours** and states that it is not a location filter: it removes only jobs whose description requires working hours in a time zone you uncheck, and the header summary now names the excluded zones. Detection now also catches clock ranges tied to a zone ("Hours: 9-5 ET", "8:00 AM - 5:00 PM EST", "7am-3:30pm Central") and lists of zones ("Eastern or Central time zone"). A requirement that lists a zone you kept checked, such as "Pacific, Mountain, or Central time zone hours", no longer removes the job.

**November 27, 2026.** Every Configuration field now has a short line under its name explaining when to use it and how it affects results: Primary versus Related titles, what Seniority words and Body evidence add to the score, that entries within a list are alternatives (any one matches), and that each hard-stop entry removes every job it matches. Fields now sit side by side in columns that scale with the window width instead of stacking in one fixed-width column, so the page is wider and shorter on large screens. Job scoring is unchanged.

**November 26, 2026 (Configuration).** The Configuration tab is reorganized into five sections grouped by what each setting does: Role match scores jobs; Hard stops, Where & when, and Salary screen jobs out; Sources sets where to look. Keyword lists are now entry chips, longer guidance sits under each section's **How this works**, and the source list and metro city lists collapse to a summary with **Edit list**. Inline messages flag settings that would block a run or screen out every job. Sources you delete from the default list now stay deleted after a reload, and **Restore default list** brings them back. **Reset all settings** now asks for confirmation. Saved settings from earlier versions load unchanged, and job scoring is unchanged.

**November 26, 2026.** The default catalog grew from about 600 to about 6,800 employer boards with US postings (see Source Catalog). Search and Configuration are now separate tabs, and the page always opens on Search. A new **Working hours I can cover** setting (Pacific, Mountain, Central, Eastern) screens out roles that explicitly require working hours in a time zone you uncheck. The public build ships with no keywords and no salary minimum, so every setting is yours to choose. The source catalog was cleaned up: employers that moved to a different job-board system now point to their current board, boards for companies that were acquired were removed or replaced with the acquirer's board, and duplicate entries for the same employer were removed. Saved source lists drop those retired entries on the next load.

**November 24, 2026.** Added Workable, Breezy HR, BambooHR and Personio feeds, and more employer boards. Ashby structured country and work-model fields now supply missing location evidence. Workable can use an explicit US-remote title when its feed omits a work model. Hybrid delivery methods and residency wording no longer imply office attendance. Saved searches and custom sources merge with new defaults.

**October 27, 2026.** US searches now require a US location or an explicit statement that the role can be performed remotely from the US or worldwide. An empty location, a bare "Remote" label, "North America" alone, a US office address in the description, and US work-authorization boilerplate do not establish US hiring eligibility. Explicit foreign locations, foreign residency requirements, and US hiring exclusions are screened out with a reason in the Run Report.

The **Exclude roles requiring non-US working hours** option defaults on. It checks explicit requirements involving named foreign business hours or time zones; occasional overseas meetings or global-office lists alone do not trigger it. It is a conservative text screen, not confirmation of employer eligibility or working hours.

**October 10, 2026.** Added verified employers from Huntr's hidden-job-market list, including Epoch AI, SpruceID, MetaLab, IDMWORKS, Skylight and Truss.

## Responsible Use

This project is intended for personal job-search triage against public job-posting data. It is closer to a public job-board API client than a traditional webpage scraper because it uses public or documented posting endpoints where available.

That does not make every use risk-free. Public access does not automatically grant unlimited rights to collect, republish, commercialize, or ignore platform terms.

Please keep usage in the lower-risk lane:

- Do not use credentials, cookies, private tokens, or logged-in sessions.
- Do not bypass CAPTCHAs, paywalls, anti-bot systems, rate limits, or access controls.
- Do not auto-apply to jobs.
- Do not use it for spam or recruiting outreach.
- Do not collect candidate personal data.
- Do not bulk republish full job descriptions as a competing job database.
- Keep source lists, run frequency and Maximum parallel connections reasonable. If a job board starts rate limiting you, lower the maximum rather than retrying harder.
- Keep the job-feed limits and the credit links described under Continuous Scan. They follow each feed's published API terms.

Relevant public references:

- Greenhouse Job Board API: https://developers.greenhouse.io/job-board
- Lever Postings API: https://github.com/lever/postings-api
- Ashby public job posting API: https://developers.ashbyhq.com/docs/public-job-posting-api
- SmartRecruiters API overview: https://developers.smartrecruiters.com/docs/customer-overview
- Remotive remote jobs API: https://github.com/remotive-com/remote-jobs-api
- Himalayas remote jobs API: https://himalayas.app/docs/remote-jobs-api
- Jobicy remote jobs API: https://github.com/Jobicy/remote-jobs-api
- Arbeitnow job board API: https://www.arbeitnow.com/blog/job-board-api

## Privacy

The app has no backend and no account system. Settings are saved in browser local storage on your machine. Done marks are kept in browser local storage on your machine as well and last until you clear the site's data. When each board was last checked is kept in the browser's IndexedDB for 6 hours. Found jobs are kept in the tab's session storage and clear when you close the tab. CSV exports are created locally by your browser.

The **Feedback** tab sends only what you type (plus your email if you add one for a reply) through the Web3Forms form relay. Ticking **Include run details** adds your browser, source count, location, posting age, connection maximum and the last run's totals; your keywords and job results are never sent.

Do not paste private resumes, credentials, application drafts, or personal candidate data into public source lists or GitHub issues.

## Limitations

- Public job-board APIs change over time.
- Browser CORS behavior can vary by platform and endpoint.
- Salary parsing is best-effort.
- Location classification is heuristic and should be checked before applying.

## License

Source code is licensed under MIT. Documentation and examples are licensed under CC BY 4.0 with attribution to Marco Policani. See `LICENSE.md`.

## Suggested GitHub Metadata

Repository description:

> Local-first job boards scanner for filtering and ranking public employer job-board postings from Greenhouse, Lever, Ashby, SmartRecruiters, Recruitee, and more.

Suggested topics:

```text
job-search
job-board
ats
greenhouse
lever
ashby
smartrecruiters
recruitee
career-tools
local-first
single-file-app
csv-export
```
