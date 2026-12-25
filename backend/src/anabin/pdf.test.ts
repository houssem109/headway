import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { isAnabinId, isAnabinType } from "./types.js";
import {
  allowPdfRequest,
  AnabinPdfError,
  clearPdfCache,
  getAnabinPdf,
  readPdfCache,
  writePdfCache,
} from "./pdf.js";

describe("Anabin PDF proxy", () => {
  it("validates fiche type and real Anabin ids", () => {
    assert.equal(isAnabinType("degree"), true);
    assert.equal(isAnabinType("institution"), true);
    assert.equal(isAnabinType("bac"), true);
    assert.equal(isAnabinType("school"), false);
    assert.equal(isAnabinId("6729e7d34a3c434b0b3cda21"), true);
    assert.equal(isAnabinId("TUN-BV04"), false);
  });

  it("deduplicates in-flight prints and serves the RAM cache", async () => {
    clearPdfCache();
    let prints = 0;
    const printer = async () => {
      prints += 1;
      await new Promise((resolve) => setTimeout(resolve, 30));
      return Buffer.from("%PDF-1.4 test");
    };

    const [first, second] = await Promise.all([
      getAnabinPdf("degree", "6729e73f4a3c434b0b3c0050", printer),
      getAnabinPdf("degree", "6729e73f4a3c434b0b3c0050", printer),
    ]);

    assert.equal(prints, 1);
    assert.equal(first.subarray(0, 5).toString(), "%PDF-");
    assert.equal(second.equals(first), true);

    const third = await getAnabinPdf("degree", "6729e73f4a3c434b0b3c0050", printer);
    assert.equal(prints, 1);
    assert.equal(third.equals(first), true);
  });

  it("expires the RAM cache after the TTL", () => {
    clearPdfCache();
    writePdfCache("degree:1", Buffer.from("%PDF-1.4"), 1_000, 50);
    assert.equal(readPdfCache("degree:1", 1_020)?.toString(), "%PDF-1.4");
    assert.equal(readPdfCache("degree:1", 1_060), null);
  });

  it("rate-limits repeated PDF requests", () => {
    const ip = `test-${Date.now()}`;
    assert.equal(allowPdfRequest(ip, 10, 2, 1000), true);
    assert.equal(allowPdfRequest(ip, 11, 2, 1000), true);
    assert.equal(allowPdfRequest(ip, 12, 2, 1000), false);
  });

  it("returns a clean error when printing fails", async () => {
    clearPdfCache();
    await assert.rejects(
      () =>
        getAnabinPdf("bac", "6729e86b4a3c434b0b3decbd", async () => {
          throw new Error("upstream down");
        }),
      (error: unknown) => error instanceof AnabinPdfError && error.code === "ANABIN_PDF_FAILED",
    );
  });
});
