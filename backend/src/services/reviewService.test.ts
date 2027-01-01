import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { readReviewInput } from "./reviewService.js";

describe("client review input", () => {
  it("accepts a rating and a comment", () => {
    assert.deepEqual(readReviewInput({ rating: 5, comment: "The verification steps were clear." }), {
      rating: 5,
      comment: "The verification steps were clear.",
    });
  });

  it("rejects a missing rating or a short comment", () => {
    assert.equal(readReviewInput({ rating: 0, comment: "The verification steps were clear." }), null);
    assert.equal(readReviewInput({ rating: 4, comment: "Too short" }), null);
    assert.equal(readReviewInput({ comment: "The verification steps were clear." }), null);
  });
});
