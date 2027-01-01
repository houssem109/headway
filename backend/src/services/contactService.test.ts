import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { isContactSubject, readContactInput } from "./contactService.js";

describe("contact form input", () => {
  it("accepts a known subject and a description", () => {
    assert.equal(isContactSubject("passport"), true);
    assert.deepEqual(readContactInput({ subject: "passport", description: "The checkbox did not save." }), {
      subject: "passport",
      description: "The checkbox did not save.",
    });
  });

  it("rejects a missing subject or a short description", () => {
    assert.equal(readContactInput({ subject: "unknown", description: "The checkbox did not save." }), null);
    assert.equal(readContactInput({ subject: "passport", description: "short" }), null);
    assert.equal(readContactInput({ subject: "passport" }), null);
  });
});
