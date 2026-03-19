/**
 * Monte Carlo Simulation Engine
 * Simulates random walks through the state diagram based on transition probabilities.
 */

import { getAdjacencyList } from './mermaid-parser.js';

/**
 * Run Monte Carlo simulation.
 * @param {Object} graph - Parsed state diagram
 * @param {Object} payoffs - Transition payoffs with probabilities
 * @param {number} iterations - Number of simulation runs
 * @param {number} maxSteps - Max steps per run
 * @returns {Object} Simulation results
 */
export function runSimulation(graph, payoffs, iterations = 10000, maxSteps = 100) {
  const adj = getAdjacencyList(graph);
  const startState = graph.initialState || graph.states[0]?.id;

  if (!startState) {
    return { error: 'No initial state found' };
  }

  const stateVisits = {};
  const transitionCounts = {};
  const endStates = {};
  const stepCounts = [];
  const actorTotalPayoffs = {};

  // Initialize counters
  for (const s of graph.states) {
    stateVisits[s.id] = 0;
    endStates[s.id] = 0;
  }
  for (const t of graph.transitions) {
    if (t.from !== '[*]') transitionCounts[t.id] = 0;
  }

  // Collect actor names
  const actors = new Set();
  for (const p of Object.values(payoffs)) {
    if (p.payoffs) {
      for (const actor of Object.keys(p.payoffs)) {
        actors.add(actor);
      }
    }
  }
  for (const actor of actors) {
    actorTotalPayoffs[actor] = [];
  }

  // Run simulations
  for (let i = 0; i < iterations; i++) {
    let current = startState;
    let steps = 0;
    const runPayoffs = {};
    for (const actor of actors) runPayoffs[actor] = 0;

    while (steps < maxSteps) {
      stateVisits[current] = (stateVisits[current] || 0) + 1;

      const outgoing = adj[current] || [];
      if (outgoing.length === 0) break;

      // Select transition based on probabilities
      const transition = selectTransition(outgoing, payoffs);
      if (!transition) break;

      transitionCounts[transition.id] = (transitionCounts[transition.id] || 0) + 1;

      // Accumulate payoffs
      const p = payoffs[transition.id];
      if (p && p.payoffs) {
        for (const actor of actors) {
          runPayoffs[actor] += (p.payoffs[actor] || 0) - (p.cost || 0) / actors.size;
        }
      }

      current = transition.to;
      steps++;
    }

    endStates[current] = (endStates[current] || 0) + 1;
    stepCounts.push(steps);

    for (const actor of actors) {
      actorTotalPayoffs[actor].push(runPayoffs[actor]);
    }
  }

  // Compute statistics
  const avgSteps = stepCounts.reduce((a, b) => a + b, 0) / iterations;
  const stdSteps = Math.sqrt(
    stepCounts.reduce((sum, s) => sum + (s - avgSteps) ** 2, 0) / iterations
  );

  const actorStats = {};
  for (const actor of actors) {
    const values = actorTotalPayoffs[actor];
    const mean = values.reduce((a, b) => a + b, 0) / values.length;
    const std = Math.sqrt(values.reduce((sum, v) => sum + (v - mean) ** 2, 0) / values.length);
    const sorted = [...values].sort((a, b) => a - b);
    actorStats[actor] = {
      mean: mean,
      std: std,
      median: sorted[Math.floor(sorted.length / 2)],
      p5: sorted[Math.floor(sorted.length * 0.05)],
      p95: sorted[Math.floor(sorted.length * 0.95)],
      min: sorted[0],
      max: sorted[sorted.length - 1]
    };
  }

  return {
    iterations,
    maxSteps,
    stateVisits,
    transitionCounts,
    endStates,
    avgSteps,
    stdSteps,
    actorStats,
    totalTransitions: graph.transitions.filter(t => t.from !== '[*]').length
  };
}

function selectTransition(outgoing, payoffs) {
  // Build weighted selection based on probabilities
  const weights = outgoing.map(t => {
    const p = payoffs[t.id];
    return p ? (p.probability || 1 / outgoing.length) : 1 / outgoing.length;
  });

  const total = weights.reduce((a, b) => a + b, 0);
  let rand = Math.random() * total;

  for (let i = 0; i < outgoing.length; i++) {
    rand -= weights[i];
    if (rand <= 0) return outgoing[i];
  }

  return outgoing[outgoing.length - 1];
}

/**
 * Render simulation results as HTML.
 */
export function renderSimulationResults(results) {
  if (!results) {
    return '<p style="color: var(--text-dim)">Click "Run Simulation" to start</p>';
  }

  if (results.error) {
    return `<div class="result-card"><h5>Error</h5><p>${results.error}</p></div>`;
  }

  let html = '';

  // Summary
  html += '<div class="result-card"><h5>Simulation Summary</h5>';
  html += `<p>Iterations: ${results.iterations.toLocaleString()}</p>`;
  html += `<p>Avg steps per run: ${results.avgSteps.toFixed(2)} (std: ${results.stdSteps.toFixed(2)})</p>`;
  html += '</div>';

  // End state distribution
  html += '<div class="result-card"><h5>End State Distribution</h5>';
  html += '<div class="bar-chart">';
  const maxVisits = Math.max(...Object.values(results.endStates));
  for (const [state, count] of Object.entries(results.endStates)) {
    const pct = (count / results.iterations * 100).toFixed(1);
    const barWidth = maxVisits > 0 ? (count / maxVisits * 100) : 0;
    html += `<div class="bar-row">
      <span class="bar-label">${state}</span>
      <div class="bar-track"><div class="bar-fill" style="width:${barWidth}%">${pct}%</div></div>
    </div>`;
  }
  html += '</div></div>';

  // State visit frequency
  html += '<div class="result-card"><h5>State Visit Frequency</h5>';
  html += '<div class="bar-chart">';
  const maxStateVisits = Math.max(...Object.values(results.stateVisits));
  for (const [state, count] of Object.entries(results.stateVisits)) {
    const barWidth = maxStateVisits > 0 ? (count / maxStateVisits * 100) : 0;
    html += `<div class="bar-row">
      <span class="bar-label">${state}</span>
      <div class="bar-track"><div class="bar-fill" style="width:${barWidth}%">${count.toLocaleString()}</div></div>
    </div>`;
  }
  html += '</div></div>';

  // Transition frequency
  html += '<div class="result-card"><h5>Transition Frequency</h5>';
  html += '<table><thead><tr><th>Transition</th><th>Count</th><th>%</th></tr></thead><tbody>';
  const totalTransitions = Object.values(results.transitionCounts).reduce((a, b) => a + b, 0);
  const sorted = Object.entries(results.transitionCounts).sort((a, b) => b[1] - a[1]);
  for (const [tid, count] of sorted) {
    const pct = totalTransitions > 0 ? (count / totalTransitions * 100).toFixed(1) : 0;
    html += `<tr><td>${tid}</td><td>${count.toLocaleString()}</td><td>${pct}%</td></tr>`;
  }
  html += '</tbody></table></div>';

  // Actor payoff statistics
  html += '<div class="result-card"><h5>Actor Payoff Statistics</h5>';
  html += '<table><thead><tr><th>Actor</th><th>Mean</th><th>Std</th><th>Median</th><th>5th %ile</th><th>95th %ile</th></tr></thead><tbody>';
  for (const [actor, stats] of Object.entries(results.actorStats)) {
    html += `<tr><td>${actor}</td><td>${stats.mean.toFixed(2)}</td><td>${stats.std.toFixed(2)}</td>`;
    html += `<td>${stats.median.toFixed(2)}</td><td>${stats.p5.toFixed(2)}</td><td>${stats.p95.toFixed(2)}</td></tr>`;
  }
  html += '</tbody></table></div>';

  return html;
}
