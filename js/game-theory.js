/**
 * Game Theory Engine
 * - Payoff matrices per actor per transition
 * - Nash equilibria via best-response enumeration
 * - Markov Decision Process with value iteration
 */

import { getAdjacencyList } from './mermaid-parser.js';

/**
 * Initialize default payoffs for all transitions.
 * Assigns heuristic payoffs based on transition semantics.
 */
export function initPayoffs(graph, actors) {
  const payoffs = {};

  for (const t of graph.transitions) {
    if (t.from === '[*]') continue;

    const base = {};
    for (const actor of actors) {
      // Heuristic: forward flow = positive, backward/quarantine = negative
      base[actor] = estimatePayoff(t, actor);
    }

    payoffs[t.id] = {
      ...t,
      payoffs: base,
      probability: 0,
      cost: 5
    };
  }

  // Normalize probabilities per state (proportional to out-degree)
  const adj = getAdjacencyList(graph);
  for (const stateId of Object.keys(adj)) {
    const outgoing = adj[stateId];
    if (outgoing.length === 0) continue;
    const prob = 1 / outgoing.length;
    for (const t of outgoing) {
      if (payoffs[t.id]) payoffs[t.id].probability = Math.round(prob * 100) / 100;
    }
  }

  return payoffs;
}

function estimatePayoff(transition, actor) {
  const label = (transition.label || '').toLowerCase();
  const to = (transition.to || '').toLowerCase();

  // Quarantine transitions are negative for all
  if (to.includes('quarantine') || label.includes('damage') || label.includes('rejection')) {
    return actor === 'Company' ? -8 : actor === 'Driver' ? -5 : -6;
  }

  // Delivery confirmation is positive
  if (label.includes('delivery') || label.includes('confirmation') || label.includes('invoice')) {
    return actor === 'Company' ? 8 : actor === 'Driver' ? 5 : 7;
  }

  // Returns are mildly negative
  if (label.includes('return') || label.includes('undelivered')) {
    return actor === 'Company' ? -3 : actor === 'Driver' ? -2 : -4;
  }

  // Standard forward flow
  if (label.includes('route') || label.includes('departure') || label.includes('arrival')) {
    return actor === 'Company' ? 4 : actor === 'Driver' ? 3 : 2;
  }

  // Customer accepts
  if (label.includes('accepts') || label.includes('shelves')) {
    return actor === 'Company' ? 6 : actor === 'Driver' ? 2 : 8;
  }

  // Quarantine cleared
  if (label.includes('cleared')) {
    return actor === 'Company' ? 3 : actor === 'Driver' ? 2 : 3;
  }

  // Default mild positive
  return actor === 'Company' ? 2 : actor === 'Driver' ? 1 : 1;
}

/**
 * Compute Nash Equilibria for each state.
 * For each state, we model a game where actors choose among available transitions.
 * Uses best-response iteration to find pure-strategy Nash equilibria.
 */
export function computeNashEquilibria(graph, payoffs, actors) {
  const adj = getAdjacencyList(graph);
  const results = {};

  for (const state of graph.states) {
    const outgoing = adj[state.id] || [];
    if (outgoing.length === 0) {
      results[state.id] = { state: state.id, equilibria: [], dominantStrategies: {} };
      continue;
    }

    // For each actor, find best-response transition
    const bestResponses = {};
    const dominantStrategies = {};

    for (const actor of actors) {
      let bestPayoff = -Infinity;
      let bestTransitions = [];

      for (const t of outgoing) {
        const p = payoffs[t.id];
        if (!p) continue;
        const payoff = p.payoffs[actor] || 0;
        if (payoff > bestPayoff) {
          bestPayoff = payoff;
          bestTransitions = [t];
        } else if (payoff === bestPayoff) {
          bestTransitions.push(t);
        }
      }

      bestResponses[actor] = bestTransitions;
      dominantStrategies[actor] = {
        transitions: bestTransitions.map(t => t.id),
        payoff: bestPayoff
      };
    }

    // Find transitions that are best-response for ALL actors (pure Nash equilibria)
    const equilibria = outgoing.filter(t =>
      actors.every(actor => bestResponses[actor].some(br => br.id === t.id))
    );

    results[state.id] = {
      state: state.id,
      equilibria: equilibria.map(t => ({
        transition: t.id,
        label: t.label,
        to: t.to,
        payoffs: payoffs[t.id]?.payoffs || {}
      })),
      dominantStrategies
    };
  }

  return results;
}

/**
 * Solve the MDP using value iteration.
 * Returns optimal policy and state values.
 */
export function solveMDP(graph, payoffs, gamma = 0.9, threshold = 0.001) {
  const adj = getAdjacencyList(graph);
  const stateIds = graph.states.map(s => s.id);

  // Initialize values
  const V = {};
  for (const s of stateIds) V[s] = 0;

  const policy = {};
  let iterations = 0;
  const maxIterations = 1000;

  while (iterations < maxIterations) {
    const newV = {};
    let maxDelta = 0;

    for (const s of stateIds) {
      const outgoing = adj[s] || [];
      if (outgoing.length === 0) {
        newV[s] = 0;
        continue;
      }

      let bestValue = -Infinity;
      let bestAction = null;

      for (const t of outgoing) {
        const p = payoffs[t.id];
        if (!p) continue;

        // Average payoff across actors as the reward
        const actorPayoffs = Object.values(p.payoffs);
        const reward = actorPayoffs.length > 0
          ? actorPayoffs.reduce((a, b) => a + b, 0) / actorPayoffs.length
          : 0;

        const value = reward - p.cost + gamma * V[t.to];
        if (value > bestValue) {
          bestValue = value;
          bestAction = t;
        }
      }

      newV[s] = bestValue;
      policy[s] = bestAction ? {
        transition: bestAction.id,
        label: bestAction.label,
        to: bestAction.to,
        value: bestValue
      } : null;

      maxDelta = Math.max(maxDelta, Math.abs(newV[s] - V[s]));
    }

    for (const s of stateIds) V[s] = newV[s];
    iterations++;

    if (maxDelta < threshold) break;
  }

  return { values: V, policy, iterations, converged: iterations < maxIterations };
}

/**
 * Render payoff editor HTML
 */
export function renderPayoffEditor(graph, payoffs, actors) {
  const transitions = graph.transitions.filter(t => t.from !== '[*]');

  if (transitions.length === 0) {
    return '<p style="color: var(--text-dim)">No transitions to analyze</p>';
  }

  let html = '<table><thead><tr><th>Transition</th>';
  for (const actor of actors) {
    html += `<th>${actor}</th>`;
  }
  html += '<th>Prob</th><th>Cost</th></tr></thead><tbody>';

  for (const t of transitions) {
    const p = payoffs[t.id];
    if (!p) continue;

    html += `<tr><td title="${t.label}">${t.from} &rarr; ${t.to}</td>`;
    for (const actor of actors) {
      const val = p.payoffs[actor] || 0;
      html += `<td><input type="number" data-transition="${t.id}" data-actor="${actor}" value="${val}" step="1"></td>`;
    }
    html += `<td><input type="number" data-transition="${t.id}" data-field="probability" value="${p.probability}" step="0.05" min="0" max="1"></td>`;
    html += `<td><input type="number" data-transition="${t.id}" data-field="cost" value="${p.cost}" step="1"></td>`;
    html += '</tr>';
  }

  html += '</tbody></table>';
  return html;
}

/**
 * Render Nash equilibria results
 */
export function renderNashResults(nashResults, actors) {
  let html = '';

  for (const [stateId, result] of Object.entries(nashResults)) {
    html += `<div class="result-card"><h5>State: ${stateId}</h5>`;

    if (result.equilibria.length > 0) {
      html += '<p><span class="badge badge-success">Nash Equilibria Found</span></p>';
      for (const eq of result.equilibria) {
        html += `<p>Transition: <strong>${eq.label || eq.transition}</strong> &rarr; ${eq.to}</p>`;
        html += '<p>Payoffs: ' + actors.map(a => `${a}: ${eq.payoffs[a] || 0}`).join(', ') + '</p>';
      }
    } else {
      html += '<p><span class="badge badge-warning">No pure Nash equilibrium</span></p>';
    }

    html += '<p>Dominant strategies:</p><ul>';
    for (const actor of actors) {
      const ds = result.dominantStrategies[actor];
      if (ds) {
        html += `<li>${actor}: ${ds.transitions.join(', ')} (payoff: ${ds.payoff})</li>`;
      }
    }
    html += '</ul></div>';
  }

  return html || '<p style="color: var(--text-dim)">Click "Compute Nash Equilibria" to analyze</p>';
}

/**
 * Render MDP results
 */
export function renderMDPResults(mdpResult) {
  if (!mdpResult) {
    return '<p style="color: var(--text-dim)">Click "Solve MDP" to compute optimal policy</p>';
  }

  let html = `<div class="result-card"><h5>MDP Solution</h5>`;
  html += `<p>Iterations: ${mdpResult.iterations} | Converged: ${mdpResult.converged ? 'Yes' : 'No'}</p></div>`;

  html += '<div class="result-card"><h5>State Values</h5><table><thead><tr><th>State</th><th>Value</th><th>Optimal Action</th></tr></thead><tbody>';

  for (const [state, value] of Object.entries(mdpResult.values)) {
    const pol = mdpResult.policy[state];
    html += `<tr><td>${state}</td><td>${value.toFixed(3)}</td>`;
    html += `<td>${pol ? `${pol.label || pol.transition} → ${pol.to}` : '(terminal)'}</td></tr>`;
  }

  html += '</tbody></table></div>';
  return html;
}
