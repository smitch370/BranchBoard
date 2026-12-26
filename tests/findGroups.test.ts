import { describe, expect, it } from "vitest";
import { clickNode, doubleClickNode, NO_GROUPS, removeGroup } from "../packages/web/src/findGroups";

describe("find groups", () => {
  it("collects clicked chats in one colour until a double click closes the group", () => {
    let board = clickNode(clickNode(NO_GROUPS, "a"), "b");
    board = doubleClickNode(clickNode(board, "c"), "c");
    expect(board.groups).toMatchObject([{ nodeIds: ["a", "b", "c"], isClosed: true }]);

    board = clickNode(board, "d");
    expect(board.groups.map((group) => group.nodeIds)).toEqual([["a", "b", "c"], ["d"]]);
    expect(board.groups[1].color).not.toBe(board.groups[0].color);
    expect(board.selectedId).toBe(board.groups[1].id);
  });

  it("removes a chat clicked again while open, and only selects a closed group", () => {
    let board = clickNode(clickNode(NO_GROUPS, "a"), "b");
    board = clickNode(board, "b");
    expect(board.groups[0].nodeIds).toEqual(["a"]);
    board = doubleClickNode(clickNode(board, "a"), "a");
    expect(board.groups).toMatchObject([{ nodeIds: ["a"], isClosed: true }]);
    expect(clickNode(board, "a").groups).toEqual(board.groups);
    expect(removeGroup(board, board.groups[0].id).groups).toEqual([]);
  });
});
