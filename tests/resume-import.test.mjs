import test from "node:test";
import assert from "node:assert/strict";
import { loadScanner } from "./scanner-sandbox.mjs";

const scanner = loadScanner(undefined, { exports: [
  "parseResume", "resumePlainText", "resumeKnownTerms", "resumeSettings", "resumeGroups",
  "resumePosting", "resumePostingHits", "resumePreviewMatch", "resumeTopMatches",
  "resumeSuggestionsFromJobs", "validResumeRoles", "analyzeJob", "baseJob",
  "readResumeExperience", "extractResumeSkills", "resumeSuggestedTitles"
] });

const early = "## Work Experience\n**Cashier** | Market | 2024 - Present\n- Handled cash, helped customers and operated POS\n## Education\nTeacher training";
const career = [
  "Professional Experience",
  "Project Manager | Acme | 2018 – 2025",
  "Managed release planning, software deployment and user acceptance testing in Jira.",
  "Project Manager | Builder | 2003 – 2018",
  "Coordinated subcontractors, site inspections and change orders in Procore.",
  "Education", "University of Washington"
].join("\n");

function score(roles, title, body, edits = {}) {
  const criteria = { titleExclude: [], bodyExclude: [], employerExclude: [], seniorityTerms: [],
    ...scanner.resumeSettings(roles), ...edits };
  criteria.resumeGroups = scanner.resumeGroups(criteria, roles);
  const job = scanner.baseJob("acme", title, "greenhouse", "", "Remote, US", "", body, null, "remote", "Acme");
  const settings = { locationCountry: "United States", locationTypes: { remote: true },
    compFloor: 0 };
  return scanner.analyzeJob(job, settings, criteria, { titleMatched: 0, bodyHydrated: 0, titleRouted: 0 });
}

test("short Markdown and Notepad histories recognize the same work and omit education", () => {
  const utf16 = Buffer.from("\ufeff" + early.replaceAll("\n", "\r\n"), "utf16le");
  const roles = scanner.parseResume(scanner.resumePlainText(utf16));
  assert.equal(roles.length, 1);
  assert.equal(roles[0].title, "Cashier");
  assert.ok(roles[0].related.includes("Checkout Clerk"));
  assert.ok(roles[0].phrases.includes("cash handling"));
  assert.ok(roles[0].phrases.includes("customer service"));
  assert.equal(scanner.parseResume("Education\nTeacher training").length, 0);
});

test("two generic titles retain separate specialties, work phrases and tools on reload", () => {
  const roles = scanner.validResumeRoles(JSON.parse(JSON.stringify(scanner.parseResume(career))));
  assert.deepEqual(roles.map(r => r.title), ["Project Manager", "Project Manager"]);
  assert.deepEqual(roles.map(r => r.specialty), ["Software", "Construction"]);
  assert.ok(roles[0].phrases.includes("release planning"));
  assert.ok(roles[1].phrases.includes("change orders"));
  assert.ok(roles[0].tools.includes("Jira"));
  assert.ok(roles[1].tools.includes("Procore"));
  const result = score(roles, "Software Project Manager", "Release planning, change orders, site inspections, Procore");
  assert.equal(result.parts.evidence.n, 1);
  assert.equal(result.parts.tools.n, 0);
  assert.equal(score([roles[0]], "Construction Project Manager", "Site inspections and change orders").bucket, "suppressed");
  assert.equal(score([roles[0]], "Project Manager", "Construction, change orders and site inspections").bucket, "suppressed");
  assert.equal(score(roles, "Coordinator", "Release planning and site inspections").bucket, "suppressed");
  assert.equal(score(roles, "Coordinator", "Release planning and software deployment").bucket, "suppressed");
});

test("one phrase earns full evidence credit and removing a chip removes its score", () => {
  const roles = scanner.parseResume("Cashier\n- Handled cash");
  const result = score(roles, "Cashier", "cash handling");
  assert.equal(result.parts.evidence.of, 1);
  assert.equal(result.score, 100);
  assert.equal(score(roles, "Cashier", "cash handling", { bodyEvidence: [] }).parts.evidence, null);
  assert.equal(score(roles, "Cashier", "cash handling", { bodyExclude: ["cash handling"] }).bucket, "suppressed");
});

test("known values and title suggestions require a complete title or repeated evidence", () => {
  assert.ok(scanner.resumeKnownTerms("Checkout Clerk").phrases.includes("cash handling"));
  assert.ok(scanner.resumeKnownTerms("Construction Project Manager").tools.includes("Procore"));
  assert.equal(scanner.resumeKnownTerms("Unknown occupation").related.length, 0);
  const role = scanner.parseResume("Cashier\n- Handled cash and stocked shelves")[0];
  const job = { title: "Counter Clerk", company: "A", body: "cash handling and stocking shelves" };
  const [group] = scanner.resumeGroups(scanner.resumeSettings([role]), [role]);
  const employers = new Map();
  const first = scanner.resumePreviewMatch(scanner.resumePosting(job), group, employers);
  assert.equal(scanner.resumeTopMatches([first, first]).length, 1);
  assert.equal(scanner.resumeSuggestionsFromJobs(employers).length, 0);
  scanner.resumePreviewMatch(scanner.resumePosting({ ...job, company: "B" }), group, employers);
  assert.deepEqual([...scanner.resumeSuggestionsFromJobs(employers)], ["Counter Clerk"]);
});

test("employer and date rows, wrapped duties, and coursework never become titles", () => {
  const roles = scanner.parseResume([
    "EXPERIENCE",
    "Principal Consultant",
    "Independent Services (Freelance), Everett, WA · February 2023 to Present",
    "Delivered workflow automation, process documentation, copy editing,",
    "and document formatting through consulting partners and specialist platforms.",
    "Senior Program Manager Software Planning and Delivery",
    "Regional Systems, Bellevue, WA · June 2024 to February 2026",
    "• Managed software planning, project scheduling and capacity planning,",
    "making capacity fit, deferral choices and shared-resource contention explicit.",
    "Senior Program Manager Revenue Technology",
    "West Coast Telecom, Redmond, WA · November 2021 to February 2024",
    "• Led portfolio governance and investment prioritization.",
    "Senior Program Manager Revenue Technology",
    "Another Firm, Seattle, WA · January 2019 to May 2020",
    "• Managed financial controls and risk management.",
    "EDUCATION AND CREDENTIALS",
    "Business & Administration Coursework"
  ].join("\n"));
  assert.deepEqual(Array.from(roles, role => role.title), ["Principal Consultant", "Program Manager", "Program Manager"]);
  assert.deepEqual([...scanner.resumeSettings(roles).seniorityTerms], ["Senior"]);
  assert.ok(roles[0].phrases.includes("document formatting"));
  assert.ok(roles[0].phrases.includes("workflow automation"));
  assert.equal(roles[1].focus, "Software Planning and Delivery");
  assert.ok(roles[1].phrases.includes("software planning"));
  assert.ok(roles[1].optionalRelated.includes("Technical Program"));
  assert.ok(!roles[1].related.includes("Technical Program"));
  assert.equal(roles[2].focus, "Revenue Technology");
  assert.ok(roles[2].phrases.includes("portfolio governance"));
  assert.ok(roles[2].phrases.includes("financial controls"));
  assert.ok(!roles[2].phrases.includes("software planning"));
  assert.equal(score([roles[0]], "Principal Consultant - Kubernetes", "DevOps, containers and cloud infrastructure").bucket, "suppressed");
});

test("a dated employer without a job title does not turn into a search role", () => {
  assert.equal(scanner.parseResume("Experience\nNorthwind, Austin, TX · 2018 to 2020\nEducation and Credentials\nBusiness Administration Coursework").length, 0);
  const roles = scanner.parseResume("Work History\nShop | Cashier | 2022 - 2024\n- Handled cash\nProject Manager | Builder | 2021 - 2022\n- Coordinated subcontractors and change orders");
  assert.deepEqual(Array.from(roles, role => role.title), ["Cashier", "Project Manager"]);
  assert.equal(roles[1].specialty, "Construction");
});

test("imported titles are short phrases, with seniority and work areas saved separately", () => {
  const roles = scanner.parseResume([
    "Experience", "Senior Program Manager Software Planning and Delivery", "- Software planning and risk management",
    "Principal PMO Manager CIO Portfolio Governance", "- Portfolio governance and capacity planning",
    "Senior Business Analyst Customer Service Operations", "- Business requirements and data analysis",
    "Senior Technical Recruiter", "- Candidate screening and technical recruiting"
  ].join("\n"));
  const settings = scanner.resumeSettings(roles);
  assert.deepEqual([...settings.titleStrong], ["Program Manager", "PMO Manager", "Business Analyst", "Technical Recruiter"]);
  assert.deepEqual([...settings.seniorityTerms], ["Senior", "Principal"]);
  assert.ok([...settings.titleStrong].every(t => t.split(/\s+/).length <= 2));
  const groups = scanner.resumeGroups(settings, scanner.validResumeRoles(settings.resumeRoles));
  assert.deepEqual([...groups[0].seniorityTerms], ["Senior"]);
  assert.deepEqual([...groups[1].seniorityTerms], ["Principal"]);
  assert.ok(groups[0].bodyEvidence.includes("software planning"));
  assert.ok(!groups[1].bodyEvidence.includes("software planning"));
});

test("a normalized posting preserves accents, whole words and symbol-based tools", () => {
  const posting = scanner.resumePosting({ title: "Sr. Engineer", body: "Café operations require C++ and .NET. ASAP." });
  assert.deepEqual([...scanner.resumePostingHits(posting, ["cafe operations", "C++", ".NET", "SAP"])],
    ["cafe operations", "C++", ".NET"]);
});

test("skills, tools, seniority and concrete work go to their own fields", () => {
  const document = scanner.readResumeExperience([
    "## Skills",
    "Investment scoring, benefits realization, Agile, Jira, Confluence, ServiceNow (end-user requests)",
    "## Experience",
    "Senior Program Manager Revenue Technology",
    "• Led release planning and software deployment in Azure DevOps.",
    "## Education",
    "Teaching Assistant, 2022"
  ].join("\n"));
  const { roles, skills, summary } = document;
  const extra = scanner.extractResumeSkills(skills, summary, roles);
  const selected = items => items.filter(item => !item.optional).map(item => item.term);
  const settings = scanner.resumeSettings(roles, { phrases: selected(extra.phrases), tools: selected(extra.tools) });
  assert.deepEqual([...settings.titleStrong], ["Program Manager"]);
  assert.deepEqual([...settings.seniorityTerms], ["Senior"]);
  assert.ok(settings.toolTerms.includes("Jira"));
  assert.ok(settings.toolTerms.includes("Confluence"));
  assert.ok(settings.toolTerms.includes("Azure DevOps"));
  assert.ok(!settings.toolTerms.includes("ServiceNow"));
  assert.equal(extra.tools.find(item => item.term === "ServiceNow").optional, true);
  for (const term of ["investment scoring", "benefits realization", "Agile", "revenue technology"]) {
    assert.ok(settings.bodyEvidence.includes(term));
  }
  for (const term of ["release planning", "software deployment"]) assert.ok(settings.bodyEvidence.includes(term), "duties join Body evidence");
  assert.ok(!settings.bodyEvidence.includes("Jira"));
  assert.equal(score(roles, "Coordinator", "Investment scoring, benefits realization, Jira", settings).bucket, "suppressed");
  assert.equal(score(roles, "Coordinator", "Release planning and software deployment, Jira", settings).bucket, "suppressed");
  assert.equal(score(roles, "Program Manager", "Release planning and software deployment, Jira", settings).parts.tools.n, 1);
});

test("summary language and a skills list stay out of the role's own work phrases", () => {
  const { roles, skills, summary } = scanner.readResumeExperience(
    "Summary\nExperienced in capacity planning and executive reporting.\nTechnical skills: Excel, Power BI\nWork Experience\nCashier\n- Operated POS and helped customers"
  );
  const shared = scanner.extractResumeSkills(skills, summary, roles);
  assert.ok(shared.phrases.some(item => item.term === "capacity planning"));
  assert.ok(shared.tools.some(item => item.term === "Power BI"));
  assert.ok(!roles[0].phrases.includes("capacity planning"));
  assert.equal("functions" in roles[0], false);
});

test("a skills-only resume offers separate tools without inventing a role", () => {
  const { roles, skills, summary } = scanner.readResumeExperience(
    "Skills: C#, C++, .NET, Java, customer service, inventory management\nEducation\nAssociate degree"
  );
  assert.equal(roles.length, 0);
  const shared = scanner.extractResumeSkills(skills, summary, roles);
  assert.deepEqual(Array.from(shared.tools, item => item.term), ["C#", "C++", ".NET", "Java"]);
  assert.deepEqual(Array.from(shared.phrases, item => item.term), ["customer service", "inventory management"]);
  assert.deepEqual([...scanner.resumeSuggestedTitles(shared.phrases.map(item => item.term))], ["Retail Associate"]);
  assert.deepEqual([...scanner.resumeSuggestedTitles(["customer service"])], []);
});

test("a compound work area supplies one specialty and keeps the search anchored to the occupation", () => {
  const roles = scanner.parseResume("Experience\nProject Manager Software Development and Deployment");
  const settings = scanner.resumeSettings(roles);
  assert.deepEqual([...settings.titleStrong], ["Project Manager"]);
  assert.deepEqual([...settings.bodyEvidence], ["Deployment"]);
  assert.equal(roles[0].specialty, "Software");
  assert.equal(score(roles, "Construction Project Manager", "Deployment of crews").bucket, "suppressed");
});

test("unclassified listed terms are optional and incidental word pairs never enter a search", () => {
  const doc = scanner.readResumeExperience("Skills: Bench mapping, Teamwork, Jira\nExperience\nCashier\n- Managed seasonal tracking and helped customers.\n- No experience with QuickBooks.");
  const [role] = doc.roles;
  const extra = scanner.extractResumeSkills(doc.skills, doc.summary, doc.roles);
  assert.deepEqual([...role.phrases], ["customer service"]);
  assert.deepEqual([...role.tools], []);
  assert.ok(extra.phrases.find(item => item.term === "Bench mapping").uncertain);
  assert.ok(extra.phrases.every(item => item.optional));
  assert.ok(extra.tools.find(item => item.term === "Jira" && !item.optional));
});

test("an explicit tools section settles an unfamiliar term without a question", () => {
  const doc = scanner.readResumeExperience("Skills: BenchSuite, batch profiling\nTools\nBenchSuite, MicaDesk\nNo experience with Jira, Confluence\nExperience\nCashier");
  const extra = scanner.extractResumeSkills(doc.skills, doc.summary, doc.roles);
  assert.deepEqual(Array.from(extra.tools, item => item.term), ["BenchSuite", "MicaDesk"]);
  assert.deepEqual(Array.from(extra.phrases, item => item.term), ["batch profiling"]);
});

test("a role's job titles share one list, count the same, and the best role scores the job", () => {
  const roles = scanner.validResumeRoles([
    { title: "Cashier", related: ["Checkout Clerk"], phrases: ["cash handling"], tools: ["Square"] },
    { title: "Store Manager", related: ["Checkout Clerk", "Shift Supervisor"], phrases: ["staff scheduling"], tools: [] }
  ]);
  const settings = scanner.resumeSettings(roles);
  assert.deepEqual([...settings.titleStrong], ["Cashier", "Store Manager", "Checkout Clerk", "Shift Supervisor"]);
  for (const gone of ["titleModerate", "functionPhrases", "descriptionScoring"]) assert.equal(gone in settings, false);
  const groups = scanner.resumeGroups(settings, roles);
  assert.deepEqual(groups.map(g => [...g.titleStrong]), [["Cashier", "Checkout Clerk"], ["Store Manager", "Checkout Clerk", "Shift Supervisor"]]);
  assert.equal(score(roles, "Checkout Clerk", "Cash handling").score, score(roles, "Cashier", "Cash handling").score);
  assert.equal(score(roles, "Checkout Clerk", "Staff scheduling").parts.evidence.n, 1, "the role whose work matches wins");
  // Removing a title in Configuration removes it from every role.
  const edited = { ...settings, titleStrong: ["Cashier", "Store Manager", "Shift Supervisor"] };
  assert.ok(scanner.resumeGroups(edited, roles).every(g => !g.titleStrong.includes("Checkout Clerk")));
});

test("suggested extra titles are not part of a role until picked", () => {
  const [role] = scanner.parseResume("Experience\nProgram Manager\n- Led portfolio governance and software planning");
  assert.ok(role.optionalRelated.length > 0);
  for (const title of role.optionalRelated) assert.ok(![role.title, ...role.related].includes(title), title);
  assert.deepEqual([...scanner.resumeSettings([role]).titleStrong], ["Program Manager"]);
});
