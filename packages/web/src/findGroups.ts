import { create } from "zustand";

export interface FindGroup {
  id: string;
  color: string;
  nodeIds: string[];
  isClosed: boolean;
}

export interface BoardGroups {
  groups: FindGroup[];
  selectedId?: string;
}

const STORAGE_KEY = "branchboard.findGroups";
const GOLDEN_ANGLE = 137.508;
export const NO_GROUPS: BoardGroups = { groups: [] };

const colorOfHue = (hue: number) => `hsl(${Math.round(hue % 360)} 70% 29%)`;

const nextColor = (groups: FindGroup[]): string => {
  const last = groups.at(-1)?.color.match(/^hsl\((\d+)/)?.[1];
  return colorOfHue(last === undefined ? Math.random() * 360 : Number(last) + GOLDEN_ANGLE);
};

export const groupOf = (board: BoardGroups, nodeId: string): FindGroup | undefined => board.groups.find((group) => group.nodeIds.includes(nodeId));

const withNode = (board: BoardGroups, nodeId: string): BoardGroups => {
  const open = board.groups.find((group) => !group.isClosed);
  if (!open) {
    const created = { id: `${Date.now().toString(36)}-${board.groups.length}-${nodeId}`, color: nextColor(board.groups), nodeIds: [nodeId], isClosed: false };
    return { groups: [...board.groups, created], selectedId: created.id };
  }
  return { groups: board.groups.map((group) => (group.id === open.id ? { ...group, nodeIds: [...group.nodeIds, nodeId] } : group)), selectedId: open.id };
};

export const clickNode = (board: BoardGroups, nodeId: string): BoardGroups => {
  const owner = groupOf(board, nodeId);
  if (!owner) return withNode(board, nodeId);
  if (owner.isClosed) return { ...board, selectedId: owner.id };
  return { groups: board.groups.map((group) => (group.id === owner.id ? { ...group, nodeIds: group.nodeIds.filter((id) => id !== nodeId) } : group)), selectedId: owner.id };
};

export const doubleClickNode = (board: BoardGroups, nodeId: string): BoardGroups => {
  if (groupOf(board, nodeId)?.isClosed) return board;
  const added = groupOf(board, nodeId) ? board : withNode(board, nodeId);
  return { ...added, groups: added.groups.map((group) => (group.nodeIds.includes(nodeId) ? { ...group, isClosed: true } : group)) };
};

export const removeGroup = (board: BoardGroups, groupId: string): BoardGroups => {
  const groups = board.groups.filter((group) => group.id !== groupId);
  return { groups, selectedId: board.selectedId === groupId ? groups.at(-1)?.id : board.selectedId };
};

const load = (): Record<string, BoardGroups> => {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "{}");
  } catch {
    return {};
  }
};

export const useFindGroups = create<{ boards: Record<string, BoardGroups>; change: (boardId: string, edit: (board: BoardGroups) => BoardGroups) => void }>((set) => ({
  boards: typeof localStorage === "undefined" ? {} : load(),
  change: (boardId, edit) =>
    set((state) => {
      const boards = { ...state.boards, [boardId]: edit(state.boards[boardId] ?? NO_GROUPS) };
      if (typeof localStorage !== "undefined") localStorage.setItem(STORAGE_KEY, JSON.stringify(boards));
      return { boards };
    }),
}));
