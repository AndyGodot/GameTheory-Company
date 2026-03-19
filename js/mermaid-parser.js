/**
 * Mermaid stateDiagram-v2 Parser
 * Parses mermaid state diagram syntax into a structured graph.
 */

export function parseStateDiagram(text) {
  const states = new Map();
  const transitions = [];
  let direction = 'TB';
  let initialState = null;

  const lines = text.split('\n');

  for (const rawLine of lines) {
    const line = rawLine.trim();

    // Skip empty lines, comments, and the diagram type declaration
    if (!line || line.startsWith('%%') || line.startsWith('stateDiagram')) continue;

    // Direction
    const dirMatch = line.match(/^direction\s+(TB|BT|LR|RL)$/);
    if (dirMatch) {
      direction = dirMatch[1];
      continue;
    }

    // State definition: STATE : Label
    const stateDefMatch = line.match(/^(\w+)\s*:\s*(.+)$/);
    if (stateDefMatch && !line.includes('-->')) {
      const [, id, label] = stateDefMatch;
      states.set(id, { id, label: label.trim() });
      continue;
    }

    // Transition: [*] --> STATE or STATE_A --> STATE_B : label
    const transMatch = line.match(/^(\[\*\]|\w+)\s*-->\s*(\[\*\]|\w+)(?:\s*:\s*(.+))?$/);
    if (transMatch) {
      const [, from, to, label] = transMatch;

      if (from === '[*]') {
        initialState = to;
      }

      // Ensure states exist
      if (from !== '[*]' && !states.has(from)) {
        states.set(from, { id: from, label: from });
      }
      if (to !== '[*]' && !states.has(to)) {
        states.set(to, { id: to, label: to });
      }

      transitions.push({
        from,
        to,
        label: label ? label.trim() : '',
        id: `${from}->${to}`
      });
      continue;
    }
  }

  return {
    states: Array.from(states.values()),
    transitions,
    direction,
    initialState
  };
}

/**
 * Get the adjacency list from a parsed graph.
 */
export function getAdjacencyList(graph) {
  const adj = {};
  for (const s of graph.states) {
    adj[s.id] = [];
  }
  for (const t of graph.transitions) {
    if (t.from !== '[*]' && adj[t.from]) {
      adj[t.from].push(t);
    }
  }
  return adj;
}

/**
 * Find all reachable states from a given start state.
 */
export function reachableStates(graph, startId) {
  const adj = getAdjacencyList(graph);
  const visited = new Set();
  const queue = [startId];

  while (queue.length > 0) {
    const current = queue.shift();
    if (visited.has(current)) continue;
    visited.add(current);
    for (const t of (adj[current] || [])) {
      if (!visited.has(t.to)) queue.push(t.to);
    }
  }

  return visited;
}
