import { describe, expect, it } from "vitest";
import { EXTERNAL_LINKS_OPTIONS, SMARTYPANTS_OPTIONS } from "./markdown-config";

describe("markdown config", () => {
  it("writes dashes the inverted way, so `--` is an en dash and `---` an em dash", () => {
    expect(SMARTYPANTS_OPTIONS).toEqual({ dashes: "inverted" });
  });

  it("keeps external links from leaking the opener or the referrer", () => {
    expect(EXTERNAL_LINKS_OPTIONS).toEqual({ rel: ["noopener", "noreferrer"] });
  });
});
