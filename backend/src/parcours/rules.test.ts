import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { decideSubmission } from "./rules.js";
import { seedSteps } from "./seed.js";
import type { InstitutionChoice } from "./types.js";

const steps = seedSteps();
const university = steps[0]!;
const financing = steps[2]!;

const institutions: InstitutionChoice[] = [
  {
    id: "aaaaaaaaaaaaaaaaaaaaaaaa",
    name: "Plus University",
    acronym: "",
    city: "Tunis",
    status: "H+",
    officialUrl: "https://anabin.kmk.org/db/institutionen/aaaaaaaaaaaaaaaaaaaaaaaa",
    searchText: "plus",
  },
  {
    id: "bbbbbbbbbbbbbbbbbbbbbbbb",
    name: "Minus University",
    acronym: "",
    city: "Sfax",
    status: "H-",
    officialUrl: "https://anabin.kmk.org/db/institutionen/bbbbbbbbbbbbbbbbbbbbbbbb",
    searchText: "minus",
  },
  {
    id: "cccccccccccccccccccccccc",
    name: "Partial University",
    acronym: "",
    city: "Sousse",
    status: "H+/-",
    officialUrl: "https://anabin.kmk.org/db/institutionen/cccccccccccccccccccccccc",
    searchText: "partial",
  },
  {
    id: "dddddddddddddddddddddddd",
    name: "Unknown University",
    acronym: "",
    city: "Tunis",
    status: "",
    officialUrl: "https://anabin.kmk.org/db/institutionen/dddddddddddddddddddddddd",
    searchText: "unknown",
  },
];

describe("step rules", () => {
  it("continues when the institution is H+", () => {
    const decision = decideSubmission({
      fields: university.fields,
      rules: university.rules,
      requiresVerification: false,
      answers: { institution: "aaaaaaaaaaaaaaaaaaaaaaaa" },
      institutions,
      contactEmail: "admin@example.com",
    });
    assert.equal(decision.outcome, "continue");
    assert.equal(decision.result.institutionUrl.includes("aaaaaaaaaaaaaaaaaaaaaaaa"), true);
  });

  it("blocks H- and H+/- and a missing status", () => {
    for (const id of ["bbbbbbbbbbbbbbbbbbbbbbbb", "cccccccccccccccccccccccc", "dddddddddddddddddddddddd"]) {
      const decision = decideSubmission({
        fields: university.fields,
        rules: university.rules,
        requiresVerification: false,
        answers: { institution: id },
        institutions,
        contactEmail: "admin@example.com",
      });
      assert.equal(decision.outcome, "block");
      assert.equal(decision.result.showContact, true);
    }
  });

  it("completes a blocked account and sends sponsorship to verification", () => {
    const blocked = decideSubmission({
      fields: financing.fields,
      rules: financing.rules,
      requiresVerification: false,
      answers: { funding: "blocked_account" },
      institutions,
      contactEmail: "admin@example.com",
    });
    const sponsor = decideSubmission({
      fields: financing.fields,
      rules: financing.rules,
      requiresVerification: false,
      answers: { funding: "sponsorship", sponsorDocument: "file" },
      institutions,
      contactEmail: "admin@example.com",
    });
    assert.equal(blocked.outcome, "continue");
    assert.equal(sponsor.outcome, "verify");
  });
});
