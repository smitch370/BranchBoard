import { useEffect, useMemo, useState } from "react";
import { chatNumberOf } from "@branchboard/core";
import { NO_GROUPS, removeGroup, useFindGroups } from "../findGroups";
import { clearCurrentHighlight, restoreOpenedDetails, revealHit, useSearchHighlights } from "../searchHighlight";
import { hitsOfNodes, type SearchHit } from "../searchHits";
import { useBoard } from "../store";
import { Icon } from "../kit/Icons";

const FOCUS_SETTLE_MS = 450;

export const FindPanel = () => {
  const boardId = useBoard((state) => state.board?.id);
  const board = useFindGroups((state) => (boardId ? state.boards[boardId] : undefined)) ?? NO_GROUPS;
  const change = useFindGroups((state) => state.change);
  const graph = useBoard((state) => state.view.graph);
  const parts = useBoard((state) => state.view.parts);
  const focusNode = useBoard((state) => state.focusNode);
  const [query, setQuery] = useState("");
  const group = board.groups.find((candidate) => candidate.id === board.selectedId) ?? board.groups.at(-1);
  const nodes = useMemo(() => (group?.nodeIds ?? []).map((id) => graph.nodes[id]).filter((node) => node && !node.deleted), [group, graph]);
  const needle = query.trim().toLowerCase();
  const hits = useMemo(() => (needle ? hitsOfNodes(nodes, parts, needle) : []), [nodes, parts, needle]);
  const [current, setCurrent] = useState(-1);
  useEffect(() => {
    setCurrent(-1);
    clearCurrentHighlight();
    restoreOpenedDetails();
  }, [needle, group?.id]);
  useSearchHighlights(query, `${group?.id}:${hits.length}:${current}`, nodes.map((node) => node.id).join(" "));
  if (!boardId || !group) return null;
  const select = async (index: number) => {
    const hit: SearchHit | undefined = hits[index];
    if (!hit) return;
    setCurrent(index);
    focusNode(hit.nodeId);
    await revealHit(hit, needle, FOCUS_SETTLE_MS);
  };
  const step = (direction: 1 | -1) => hits.length > 0 && void select((current + direction + hits.length) % hits.length);
  const numberOf = (nodeId: string) => (
    <span className="node-number is-grouped" style={{ background: group.color }}>{chatNumberOf(graph, nodeId)}</span>
  );
  return (
    <div className="find-panel" role="search" aria-label="Find in node group">
      <div className="find-groups">
        {board.groups.map((candidate, index) => (
          <button
            key={candidate.id}
            className={`find-swatch${candidate.id === group.id ? " is-active" : ""}`}
            style={{ background: candidate.color }}
            title={`Group ${index + 1}: ${candidate.nodeIds.length} chats${candidate.isClosed ? "" : " (still adding)"}`}
            aria-label={`Search group ${index + 1}`}
            aria-pressed={candidate.id === group.id}
            onClick={() => change(boardId, (state) => ({ ...state, selectedId: candidate.id }))}
          />
        ))}
        <button className="find-remove" onClick={() => change(boardId, (state) => removeGroup(state, group.id))} title="Remove this group" aria-label="Remove this group">×</button>
      </div>
      <label className="search-field">
        <Icon name="search" />
        <input value={query} placeholder="Find" aria-label="Find" onChange={(event) => setQuery(event.target.value)} onKeyDown={(event) => event.key === "Enter" && step(event.shiftKey ? -1 : 1)} />
      </label>
      <div className="find-status">
        {needle ? (hits.length === 0 ? "No matches" : `${current + 1 || "–"} of ${hits.length}`) : `${nodes.length} ${nodes.length === 1 ? "chat" : "chats"}${group.isClosed ? "" : " · double-click a number to finish"}`}
      </div>
      <div className="find-results">
        {needle
          ? hits.map((hit, index) => (
              <button key={index} className={`search-hit${index === current ? " is-current" : ""}`} onClick={() => void select(index)}>
                <span className="find-title">{numberOf(hit.nodeId)}<span>{graph.nodes[hit.nodeId]?.title}</span></span>
                <span className="search-snippet">{hit.before}<mark>{hit.match}</mark>{hit.after}</span>
              </button>
            ))
          : nodes.map((node) => (
              <button key={node.id} className="search-hit" onClick={() => focusNode(node.id)}>
                <span className="find-title">{numberOf(node.id)}<span>{node.title}</span></span>
              </button>
            ))}
      </div>
    </div>
  );
};
