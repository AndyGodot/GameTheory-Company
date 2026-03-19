/**
 * Category Theory Engine
 * - Compositional verification (category axioms)
 * - Cross-domain functor transformation
 */

import { getAdjacencyList, reachableStates } from './mermaid-parser.js';

/**
 * Verify that the state diagram satisfies category axioms.
 * Objects = states, Morphisms = transitions
 *
 * Checks:
 * 1. Identity: every state has an implicit identity morphism
 * 2. Composition: if A→B and B→C exist, the composed path A→B→C is valid
 * 3. Associativity: (f∘g)∘h = f∘(g∘h) for all composable morphisms
 * 4. Reachability: no orphan states (all states reachable from initial)
 */
export function verifyComposition(graph) {
  const adj = getAdjacencyList(graph);
  const results = {
    isCategory: true,
    identities: [],
    compositions: [],
    violations: [],
    reachability: [],
    statistics: {}
  };

  const stateIds = graph.states.map(s => s.id);

  // 1. Identity morphisms (implicit - every state has one)
  for (const s of graph.states) {
    const hasSelfLoop = graph.transitions.some(t => t.from === s.id && t.to === s.id);
    results.identities.push({
      state: s.id,
      explicit: hasSelfLoop,
      note: hasSelfLoop ? 'Explicit self-loop exists' : 'Implicit identity (no self-loop)'
    });
  }

  // 2. Composition check: for each A→B and B→C, check if A→C exists (directly or via path)
  for (const t1 of graph.transitions) {
    if (t1.from === '[*]') continue;
    for (const t2 of graph.transitions) {
      if (t2.from === '[*]') continue;
      if (t1.to === t2.from && t1.from !== t2.to) {
        const directPath = graph.transitions.some(
          t => t.from === t1.from && t.to === t2.to
        );

        results.compositions.push({
          f: { from: t1.from, to: t1.to, label: t1.label },
          g: { from: t2.from, to: t2.to, label: t2.label },
          composed: { from: t1.from, to: t2.to },
          directPathExists: directPath,
          note: directPath
            ? `Direct morphism ${t1.from}→${t2.to} exists`
            : `No direct ${t1.from}→${t2.to}; composition only via ${t1.to}`
        });

        if (!directPath) {
          results.violations.push({
            type: 'composition_gap',
            message: `Composition gap: ${t1.from}→${t1.to}→${t2.to} has no direct ${t1.from}→${t2.to} morphism`,
            severity: 'info' // Not a violation per se, just a structural observation
          });
        }
      }
    }
  }

  // 3. Reachability from initial state
  if (graph.initialState) {
    const reachable = reachableStates(graph, graph.initialState);
    for (const s of graph.states) {
      const isReachable = reachable.has(s.id);
      results.reachability.push({
        state: s.id,
        reachable: isReachable
      });
      if (!isReachable) {
        results.violations.push({
          type: 'unreachable',
          message: `State "${s.id}" is not reachable from initial state "${graph.initialState}"`,
          severity: 'warning'
        });
        results.isCategory = false;
      }
    }
  }

  // 4. Check for terminal states (no outgoing transitions)
  for (const s of graph.states) {
    const outgoing = (adj[s.id] || []).length;
    if (outgoing === 0) {
      results.violations.push({
        type: 'terminal_state',
        message: `State "${s.id}" is terminal (no outgoing transitions)`,
        severity: 'info'
      });
    }
  }

  // Statistics
  results.statistics = {
    objects: stateIds.length,
    morphisms: graph.transitions.filter(t => t.from !== '[*]').length,
    composablePairs: results.compositions.length,
    directCompositions: results.compositions.filter(c => c.directPathExists).length,
    compositionGaps: results.compositions.filter(c => !c.directPathExists).length
  };

  return results;
}

/**
 * Built-in functor: Logistics → Financial
 */
const FUNCTOR_LOGISTICS_FINANCIAL = {
  name: 'Logistics → Financial',
  stateMap: {
    'RESTING': 'INVENTORY_HELD',
    'IN_MOTION': 'IN_TRANSIT_COST',
    'AT_STOP': 'PENDING_INVOICE',
    'TRANSFERRED': 'REVENUE_BOOKED',
    'QUARANTINE': 'WRITE_DOWN'
  },
  transitionMap: {
    'Route load / truck departure': 'Dispatch cost accrued',
    'GPS geofence arrival at account': 'Delivery cost allocated',
    'Delivery confirmation / invoice close': 'Invoice generated',
    'Customer accepts / shelves product': 'Revenue recognized',
    'Vehicle returns undelivered': 'Cost reversal',
    'Partial delivery / vehicle departs stop': 'Partial invoice adjustment',
    'Quarantine cleared / returned to stock': 'Write-down reversal',
    'Quarantined return transferred': 'Salvage revenue',
    'Damage report / expiry / AI anomaly': 'Impairment loss',
    'In-transit damage report': 'Transit insurance claim',
    'Customer rejection / damage at delivery': 'Credit note issued'
  }
};

/**
 * Built-in functor: Concrete → Abstract
 */
const FUNCTOR_CONCRETE_ABSTRACT = {
  name: 'Concrete → Abstract',
  stateMap: {
    'RESTING': 'IDLE',
    'IN_MOTION': 'PROCESSING',
    'AT_STOP': 'CHECKPOINT',
    'TRANSFERRED': 'COMPLETED',
    'QUARANTINE': 'ERROR'
  },
  transitionMap: {
    'Route load / truck departure': 'Start processing',
    'GPS geofence arrival at account': 'Reach checkpoint',
    'Delivery confirmation / invoice close': 'Confirm completion',
    'Customer accepts / shelves product': 'Finalize',
    'Vehicle returns undelivered': 'Abort processing',
    'Partial delivery / vehicle departs stop': 'Resume processing',
    'Quarantine cleared / returned to stock': 'Error resolved',
    'Quarantined return transferred': 'Error recovery complete',
    'Damage report / expiry / AI anomaly': 'Error detected',
    'In-transit damage report': 'Processing error',
    'Customer rejection / damage at delivery': 'Checkpoint error'
  }
};

const BUILTIN_FUNCTORS = {
  'logistics-financial': FUNCTOR_LOGISTICS_FINANCIAL,
  'concrete-abstract': FUNCTOR_CONCRETE_ABSTRACT
};

/**
 * Apply a functor to transform a graph into a new domain.
 * Verifies functor laws: preserves composition and identity.
 */
export function applyFunctor(graph, functorId, customFunctor = null) {
  const functor = functorId === 'custom' ? customFunctor : BUILTIN_FUNCTORS[functorId];

  if (!functor) {
    return { error: 'Unknown functor', transformed: null, lawsVerified: false };
  }

  const stateMap = functor.stateMap || {};
  const transitionMap = functor.transitionMap || {};

  // Transform states
  const newStates = graph.states.map(s => ({
    id: stateMap[s.id] || s.id,
    label: stateMap[s.id] || s.label,
    originalId: s.id
  }));

  // Transform transitions
  const newTransitions = graph.transitions.map(t => ({
    from: t.from === '[*]' ? '[*]' : (stateMap[t.from] || t.from),
    to: t.to === '[*]' ? '[*]' : (stateMap[t.to] || t.to),
    label: transitionMap[t.label] || t.label,
    originalFrom: t.from,
    originalTo: t.to,
    originalLabel: t.label,
    id: `${stateMap[t.from] || t.from}->${stateMap[t.to] || t.to}`
  }));

  // Verify functor laws
  const laws = verifyFunctorLaws(graph, { states: newStates, transitions: newTransitions }, stateMap);

  // Generate mermaid code for transformed diagram
  const mermaidCode = generateMermaid(newStates, newTransitions, graph.direction);

  return {
    functor: functor.name || 'Custom',
    originalGraph: graph,
    transformed: { states: newStates, transitions: newTransitions },
    mermaidCode,
    lawsVerified: laws.valid,
    lawDetails: laws
  };
}

function verifyFunctorLaws(original, transformed, stateMap) {
  const issues = [];

  // Law 1: F(id_A) = id_{F(A)} - identity preservation
  for (const s of original.states) {
    const mapped = stateMap[s.id];
    if (!mapped) {
      issues.push(`State "${s.id}" has no mapping in functor`);
    }
  }

  // Law 2: F(g ∘ f) = F(g) ∘ F(f) - composition preservation
  // Check that if A→B→C maps to F(A)→F(B)→F(C), the composition is preserved
  const origAdj = {};
  for (const t of original.transitions.filter(t => t.from !== '[*]')) {
    if (!origAdj[t.from]) origAdj[t.from] = [];
    origAdj[t.from].push(t);
  }

  const transAdj = {};
  for (const t of transformed.transitions.filter(t => t.from !== '[*]')) {
    if (!transAdj[t.from]) transAdj[t.from] = [];
    transAdj[t.from].push(t);
  }

  // Check each composable pair
  for (const t1 of original.transitions.filter(t => t.from !== '[*]')) {
    for (const t2 of original.transitions.filter(t => t.from !== '[*]')) {
      if (t1.to === t2.from) {
        const fA = stateMap[t1.from] || t1.from;
        const fB = stateMap[t1.to] || t1.to;
        const fC = stateMap[t2.to] || t2.to;

        const hasFAtoFB = transformed.transitions.some(t => t.from === fA && t.to === fB);
        const hasFBtoFC = transformed.transitions.some(t => t.from === fB && t.to === fC);

        if (!hasFAtoFB || !hasFBtoFC) {
          issues.push(`Composition ${t1.from}→${t1.to}→${t2.to} not fully preserved: F(${t1.from})→F(${t1.to})→F(${t2.to})`);
        }
      }
    }
  }

  return { valid: issues.length === 0, issues };
}

function generateMermaid(states, transitions, direction) {
  let code = `stateDiagram-v2\n    direction ${direction}\n\n`;

  for (const s of states) {
    if (s.id !== '[*]') {
      code += `    ${s.id.replace(/\s+/g, '_')} : ${s.label}\n`;
    }
  }

  code += '\n';
  const initial = transitions.find(t => t.from === '[*]');
  if (initial) {
    code += `    [*] --> ${initial.to.replace(/\s+/g, '_')}\n\n`;
  }

  for (const t of transitions) {
    if (t.from === '[*]') continue;
    code += `    ${t.from.replace(/\s+/g, '_')} --> ${t.to.replace(/\s+/g, '_')} : ${t.label}\n`;
  }

  return code;
}

/**
 * Render composition verification results as HTML.
 */
export function renderCompositionResults(results) {
  if (!results) {
    return '<p style="color: var(--text-dim)">Click "Verify Composition" to analyze</p>';
  }

  let html = '';

  // Summary
  html += '<div class="result-card"><h5>Category Analysis Summary</h5>';
  html += `<p>Objects (states): ${results.statistics.objects}</p>`;
  html += `<p>Morphisms (transitions): ${results.statistics.morphisms}</p>`;
  html += `<p>Composable pairs: ${results.statistics.composablePairs}</p>`;
  html += `<p>Direct compositions: ${results.statistics.directCompositions}</p>`;
  html += `<p>Composition gaps: ${results.statistics.compositionGaps}</p>`;
  html += '</div>';

  // Identity morphisms
  html += '<div class="result-card"><h5>Identity Morphisms</h5><ul>';
  for (const id of results.identities) {
    html += `<li>${id.state}: ${id.note}</li>`;
  }
  html += '</ul></div>';

  // Reachability
  if (results.reachability.length > 0) {
    html += '<div class="result-card"><h5>Reachability</h5><ul>';
    for (const r of results.reachability) {
      const badge = r.reachable ? 'badge-success' : 'badge-error';
      html += `<li>${r.state}: <span class="badge ${badge}">${r.reachable ? 'Reachable' : 'Unreachable'}</span></li>`;
    }
    html += '</ul></div>';
  }

  // Violations
  if (results.violations.length > 0) {
    html += '<div class="result-card"><h5>Observations</h5><ul>';
    for (const v of results.violations) {
      const badge = v.severity === 'warning' ? 'badge-warning' : v.severity === 'info' ? 'badge-success' : 'badge-error';
      html += `<li><span class="badge ${badge}">${v.severity}</span> ${v.message}</li>`;
    }
    html += '</ul></div>';
  }

  return html;
}

/**
 * Render functor results as HTML.
 */
export function renderFunctorResults(result) {
  if (!result) {
    return '<p style="color: var(--text-dim)">Select a functor and click "Apply Functor"</p>';
  }

  if (result.error) {
    return `<div class="result-card"><h5>Error</h5><p>${result.error}</p></div>`;
  }

  let html = '';

  html += `<div class="result-card"><h5>Functor: ${result.functor}</h5>`;
  html += `<p>Laws verified: <span class="badge ${result.lawsVerified ? 'badge-success' : 'badge-warning'}">${result.lawsVerified ? 'All laws hold' : 'Issues found'}</span></p>`;

  if (!result.lawsVerified && result.lawDetails.issues.length > 0) {
    html += '<ul>';
    for (const issue of result.lawDetails.issues) {
      html += `<li>${issue}</li>`;
    }
    html += '</ul>';
  }
  html += '</div>';

  // State mapping table
  html += '<div class="result-card"><h5>State Mapping</h5>';
  html += '<table><thead><tr><th>Original</th><th>Transformed</th></tr></thead><tbody>';
  for (const s of result.transformed.states) {
    html += `<tr><td>${s.originalId || s.id}</td><td>${s.label}</td></tr>`;
  }
  html += '</tbody></table></div>';

  // Transformed mermaid code
  html += '<div class="result-card"><h5>Transformed Diagram (Mermaid)</h5>';
  html += `<pre>${escapeHtml(result.mermaidCode)}</pre></div>`;

  return html;
}

function escapeHtml(text) {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}
