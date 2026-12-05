import { describe, expect, it } from "vitest";
import { toggleVote, voterLine } from "../votes";

describe("toggleVote", () => {
  const votes = { a: ["x"], b: ["me", "y"] };
  it("adds my vote without mutating the input", () => {
    const next = toggleVote(votes, "a", "me", true);
    expect(next.a).toEqual(["x", "me"]);
    expect(votes.a).toEqual(["x"]);
  });
  it("removes my vote", () => {
    expect(toggleVote(votes, "b", "me", false).b).toEqual(["y"]);
  });
  it("is idempotent when the vote is already in that state", () => {
    expect(toggleVote(votes, "b", "me", true).b).toEqual(["me", "y"]);
    expect(toggleVote(votes, "a", "me", false).a).toEqual(["x"]);
  });
  it("creates the list for a place with no votes", () => {
    expect(toggleVote(votes, "c", "me", true).c).toEqual(["me"]);
  });
});

describe("voterLine", () => {
  it("says nobody has voted", () => {
    expect(voterLine([], "me", {})).toBe("No votes yet");
  });
  it("names voters, with You for me and ? for unknown ids", () => {
    expect(voterLine(["me", "y", "z"], "me", { y: "Aina" })).toBe("You, Aina, ?");
  });
});
