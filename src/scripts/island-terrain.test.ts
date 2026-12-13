import { Box3, Color } from "three";
import { describe, expect, it } from "vitest";
import { BODY_HALF } from "../lib/surfacing";
import { buildCreature } from "./island-terrain";

describe("the large animal", () => {
  it("reaches as far from its origin as the swim planner assumes", () => {
    const { creature, dispose } = buildCreature({
      body: new Color(0x222222),
      belly: new Color(0xeeeeee),
      spout: new Color(0xffffff),
    });
    const box = new Box3().setFromObject(creature);
    const reach = Math.max(
      Math.abs(box.min.x),
      Math.abs(box.max.x),
      Math.abs(box.min.z),
      Math.abs(box.max.z)
    );
    expect(reach).toBeLessThanOrEqual(BODY_HALF);
    expect(reach).toBeGreaterThan(BODY_HALF * 0.85);
    dispose();
  });
});
