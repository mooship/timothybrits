import { describe, expect, it } from "vitest";
import { jsonLdScript } from "./json-ld";

describe("jsonLdScript", () => {
  it("matches JSON.stringify when there is no angle bracket", () => {
    const data = { "@type": "Person", name: "A & B", n: [1, 2] };
    expect(jsonLdScript(data)).toBe(JSON.stringify(data));
  });

  it("escapes every < so a value cannot close the script element", () => {
    const out = jsonLdScript({ name: "</script><script>alert(1)</script>" });
    expect(out).not.toContain("<");
    expect(out).toContain("\\u003c/script>");
  });

  it("round-trips to the same data", () => {
    const data = { a: "x</script>y", b: ["<!--"] };
    expect(JSON.parse(jsonLdScript(data))).toEqual(data);
  });
});
