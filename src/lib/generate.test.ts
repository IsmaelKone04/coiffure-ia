import { describe, expect, it } from "vitest";
import { encodeWithinBudget } from "./generate";

const fake = (calls: number[]) => async (q: number) => {
  calls.push(Math.round(q * 10) / 10);
  return new Blob([new Uint8Array(Math.round(q * 1000))]);
};

describe("encodeWithinBudget", () => {
  it("garde le premier essai s'il tient dans le budget", async () => {
    const calls: number[] = [];
    await encodeWithinBudget(fake(calls), 5000);
    expect(calls).toEqual([0.9]);
  });
  it("baisse la qualité par paliers jusqu'à passer sous le budget", async () => {
    const calls: number[] = [];
    const blob = await encodeWithinBudget(fake(calls), 650);
    expect(calls).toEqual([0.9, 0.8, 0.7, 0.6]);
    expect(blob.size).toBeLessThanOrEqual(650);
  });
  it("s'arrête à la qualité minimale si le budget est inatteignable", async () => {
    const calls: number[] = [];
    await encodeWithinBudget(fake(calls), 1);
    expect(calls.at(-1)).toBe(0.5);
  });
});
