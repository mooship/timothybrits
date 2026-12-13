import { describe, expect, it } from "vitest";
import { getEmailAddress } from "./email";

describe("getEmailAddress", () => {
  it("returns the contact address", () => {
    expect(getEmailAddress()).toBe("hello@timothybrits.co.za");
  });
});
