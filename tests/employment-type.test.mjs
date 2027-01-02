// Employment type: permanent, contract on payroll, independent contractor, corp to corp or unpaid, read from
// a posting in the wording used in the United States, Canada and Mexico.
// Run with: node --test "tests/*.test.mjs"
import test from "node:test";
import assert from "node:assert/strict";
import { loadScanner } from "./scanner-sandbox.mjs";

const s = loadScanner(undefined, { exports: ["hireTypesOf", "HIRE_TERMS", "analyzeJob", "baseJob"] });
const read = (body, title = "Program Manager", employmentType = "") => s.hireTypesOf({ title, body, employmentType }).join("+") || "unknown";
const CONTRACT = "payroll+independent+corp";
const each = (want, list) => { for (const text of list) assert.equal(read(text), want, text); };

test("United States wording", () => {
  each("corp", ["Corp-to-corp contract through our vendor.", "C2C only.", "Tax terms: Corp 2 Corp"]);
  each("payroll", ["W2 contract role, no C2C.", "This is a 6-month contract. W-2 only."]);
  each("employee+payroll", ["W-2 only, no C2C or 1099.", "Hourly rate: $60 (W2)"]);
  each("independent", ["This is a remote 1099 role.", "You will work as an independent contractor."]);
  each("payroll+corp", ["Contract position, open to W2 or C2C."]);
  each(CONTRACT, ["This is a 12-month contract.", "Contract-to-hire opportunity.", "Employment type: Temporary", "This is a fixed-term position."]);
  each("employee", ["This is a permanent, full-time position.", "Direct hire with benefits.", "Permanent position. Not a contract role."]);
});

test("Canadian wording, in English and French", () => {
  each("payroll", ["12-month contract, T4 only."]);
  each("independent", ["Contract position paid as T4A.", "Ce poste est pour un travailleur autonome.", "Travail à la pige."]);
  each("corp", ["Open to incorporated contractors."]);
  each("independent+corp", ["Travailleur autonome ou incorporé."]);
  each(CONTRACT, ["Contrat à durée déterminée de 12 mois.", "Poste temporaire.", "Maternity leave replacement."]);
  each("employee", ["Poste permanent à temps plein.", "Contrat à durée indéterminée."]);
});

test("Mexican wording", () => {
  each("independent", ["Pago por honorarios.", "Esquema de asimilados a salarios."]);
  each("corp", ["Contratación como persona moral."]);
  each("employee+payroll", ["Contratación 100% nómina."]);
  each(CONTRACT, ["Contrato por tiempo determinado.", "Puesto temporal."]);
  each("employee", ["Contrato por tiempo indeterminado.", "Contratación directa por la empresa.", "Puesto de planta."]);
});

test("words that aren't this job's own terms are ignored", () => {
  each("unknown", [
    "Own contract management and vendor contracts.", "Prepare W-2s and 1099 reporting at year end.", "File 1099 forms.",
    "Long-term opportunity to grow.", "All changes are incorporated into the plan.", "Customers on a 12-month service contract.",
    "Sell B2B software to corporate clients.", "Atención a clientes persona moral.", "Supervisa la planta de producción.",
    "Classify independent contractor engagements for compliance."
  ]);
});

test("volunteer and unpaid jobs, not jobs or benefits that mention volunteers", () => {
  each("volunteer", ["This is a volunteer position.", "This is an unpaid, part-time internship.", "This role is unpaid.", "This is a volunteer (unpaid) role, 5 hours a week.",
    "Poste bénévole.", "Stage non rémunéré.", "Puesto voluntario.", "Prácticas no remuneradas."]);
  each("unknown", ["We offer paid volunteer time off.", "Experience refers to paid and unpaid experience, including volunteer work.", "Manage volunteer roles across chapters.",
    "This is not an unpaid position.", "2 years in a paid or unpaid position.", "Unpaid leave is available.", "Volunteer position experience is welcome."]);
  for (const title of ["Grant Writer (Volunteer)", "Board Member - Volunteer", "Volunteer - Web Designer", "Unpaid Internship", "HR Coordinator (Volunteer/Remote)", "Writer Intern/Volunteer", "Hospice Volunteer", "Volunteer Firefighter"]) assert.equal(read("", title), "volunteer", title);
  for (const title of ["Volunteer Coordinator", "Director, Volunteer Programs", "Manager, Volunteer Engagement (Remote)"]) assert.equal(read("", title), "unknown", title);
  assert.equal(read("", "Program Manager", "Volunteer"), "volunteer");
});

test("titles and the board's own field", () => {
  for (const title of ["Program Manager (Contract)", "Program Manager - 6 Month Contract", "Interim Program Director", "Program Manager (FTC)"]) assert.equal(read("", title), CONTRACT, title);
  for (const title of ["Contract Manager", "Contracts Administrator", "Subcontractor Program Manager", "Tempo Program Manager"]) assert.equal(read("", title), "unknown", title);
  assert.equal(read("", "Program Manager", "FullTime"), "employee");
  assert.equal(read("", "Magasinier", "Usine – Temps plein"), "employee");
  assert.equal(read("", "Program Manager", "Contract"), CONTRACT);
  assert.equal(read("", "Program Manager", "Permanent / Contract"), "employee+" + CONTRACT);
  assert.equal(read("This is a 12 month fixed-term contract.", "Program Manager", "FullTime"), CONTRACT);
});

test("a job is screened out only when it states a type and you accept none of them", () => {
  const stats = new Proxy({}, { get: () => 0, set: () => true });
  const criteria = { titleStrong: ["Program Manager"], seniorityTerms: [], bodyEvidence: [], titleExclude: [], bodyExclude: [], employerExclude: [] };
  const run = (body, hireTypes) => s.analyzeJob(
    s.baseJob("acme", "Program Manager", "greenhouse", "", "Remote, US", "", body, { low: 180000, high: 200000, currency: "USD", from: "field" }, "remote", "Acme"),
    { scoreMain: 60, scoreReview: 30, compFloor: 170000, locationCountry: "United States", locationTypes: { remote: true }, travelMax: 100, ...(hireTypes ? { hireTypes } : {}) }, criteria, stats);
  const noCorp = ["employee", "payroll", "independent"];
  const out = run("Corp-to-corp only.", noCorp);
  assert.deepEqual([out.bucket, out.stop, out.reason], ["suppressed", "type", "employment type: corp to corp"]);
  for (const body of ["This is a 12-month contract.", "Open to W2 or C2C.", "We build great software.", "No C2C."]) assert.equal(run(body, noCorp).bucket, "main", body);
  assert.equal(run("This is a 12-month contract.", ["employee"]).reason, "employment type: contract");
  assert.equal(run("Corp-to-corp only.").bucket, "main");
  // Saved results lose their description after a reload, so the reading is kept with the job.
  const kept = run("Corp-to-corp only.");
  assert.equal(s.analyzeJob({ ...kept, body: "" }, { scoreMain: 60, scoreReview: 30, compFloor: 170000, locationCountry: "United States", locationTypes: { remote: true }, hireTypes: noCorp }, criteria, stats).reason, "employment type: corp to corp");
});

test("every term in the tooltips is recognized", () => {
  const missed = [];
  for (const [country, types] of Object.entries(s.HIRE_TERMS))
    for (const [type, [, terms]] of Object.entries(types))
      for (const term of terms.split(", ")) if (!s.hireTypesOf({ title: "", body: term }).includes(type)) missed.push(`${country} ${type}: ${term}`);
  assert.deepEqual(missed, []);
});

test("recruiting notices, contract dates and trades are not this job's terms (Build 2027-01-02.8)", () => {
  assert.equal(read("We reserve the right to hire any candidates sent unsolicited and will not pay any fees.", undefined, "Full-time"), "employee");
  assert.equal(read("Certification within 12 months of contract award."), "unknown");
  assert.equal(read("Scale our workforce, including 1099 and part-time supply."), "unknown");
  assert.equal(read("Use existing resources (1099 pool, PRN) to meet demand."), "unknown");
  assert.equal(read("Run projects in the field.", "Project Manager - Electrical Contractor", "Full-time"), "employee");
  assert.equal(read("Lead the project team.", "Federal Program Manager", "Contingent on Award"), "unknown");
  // The same words as real terms still count.
  assert.equal(read("Right to hire after six months, W2 or 1099 contractor basis.", "Program Manager (Contract)").includes("payroll"), true); assert.equal(read("This is a temp to hire role."), "payroll+independent+corp");
  assert.equal(read("Pay is $60 an hour on 1099."), "independent");
  assert.equal(read("Six months.", "Project Manager - Contractor"), "payroll+independent+corp");
  assert.equal(read("This is a 6 month contract position."), "payroll+independent+corp");
});
