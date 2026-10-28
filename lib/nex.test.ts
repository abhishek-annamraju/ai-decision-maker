import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { NEX_EMOTIONS } from "@/lib/nex";

describe("Nex", () => {
  it("has a sprite for every emotion", () => {
    for (const e of NEX_EMOTIONS) {
      expect(existsSync(resolve(__dirname, `../public/nex/${e}.webp`)), e).toBe(true);
    }
  });
});
