/**
 * Main Application Controller
 * Wires together: mermaid editor, parser, game theory, category theory, simulation, and n8n.
 */

import { parseStateDiagram } from './mermaid-parser.js';
import { initMermaidEditor } from './mermaid-editor.js';
import {
  initPayoffs, computeNashEquilibria, solveMDP,
  renderPayoffEditor, renderNashResults, renderMDPResults
} from './game-theory.js';
import {
  verifyComposition, applyFunctor,
  renderCompositionResults, renderFunctorResults
} from './category-theory.js';
import { runSimulation, renderSimulationResults } from './simulation.js';
import { N8nClient } from './n8n-client.js';
import { graphToN8nWorkflow, renderWorkflowPreview } from './n8n-converter.js';

// ── State ──────────────────────────────────────────────────
let currentGraph = null;
let currentPayoffs = {};
let actors = ['Company', 'Driver', 'Customer'];
let n8nClient = new N8nClient();

// ── Example Diagrams ───────────────────────────────────────
const EXAMPLES = {
  logistics: `stateDiagram-v2
    direction TB

    %% Define the 5 Operational States
    RESTING : RESTING (RST)
    IN_MOTION : IN_MOTION (MOT)
    AT_STOP : AT_STOP (STP)
    TRANSFERRED : TRANSFERRED (TRF)
    QUARANTINE : QUARANTINE (QRN)

    %% Initial Entry Point
    [*] --> RESTING

    %% Standard Operational Flow
    RESTING --> IN_MOTION : Route load / truck departure
    IN_MOTION --> AT_STOP : GPS geofence arrival at account
    AT_STOP --> TRANSFERRED : Delivery confirmation / invoice close
    TRANSFERRED --> RESTING : Customer accepts / shelves product

    %% Alternate Flows & Returns
    IN_MOTION --> RESTING : Vehicle returns undelivered
    AT_STOP --> IN_MOTION : Partial delivery / vehicle departs stop
    QUARANTINE --> RESTING : Quarantine cleared / returned to stock
    QUARANTINE --> TRANSFERRED : Quarantined return transferred

    %% Quarantine Triggers
    RESTING --> QUARANTINE : Damage report / expiry / AI anomaly
    IN_MOTION --> QUARANTINE : In-transit damage report
    AT_STOP --> QUARANTINE : Customer rejection / damage at delivery`
};

// ── Initialization ─────────────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
  const inputEl = document.getElementById('mermaid-input');
  const previewEl = document.getElementById('mermaid-preview');
  const statusEl = document.getElementById('parse-status');

  // Initialize mermaid editor
  const editor = initMermaidEditor(inputEl, previewEl, statusEl, onDiagramChange);

  // Load default example
  editor.setValue(EXAMPLES.logistics);

  // ── Tab Navigation ─────────────────────────────────────
  document.querySelectorAll('.tab').forEach(tab => {
    tab.addEventListener('click', () => {
      document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
      document.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));
      tab.classList.add('active');
      document.getElementById(`tab-${tab.dataset.tab}`).classList.add('active');
    });
  });

  // Sub-tab navigation
  document.querySelectorAll('.sub-tab').forEach(tab => {
    tab.addEventListener('click', () => {
      const parent = tab.closest('.tab-content');
      parent.querySelectorAll('.sub-tab').forEach(t => t.classList.remove('active'));
      parent.querySelectorAll('.sub-content').forEach(c => c.classList.remove('active'));
      tab.classList.add('active');
      document.getElementById(`subtab-${tab.dataset.subtab}`).classList.add('active');
    });
  });

  // ── Example Selector ───────────────────────────────────
  document.getElementById('example-select').addEventListener('change', (e) => {
    const key = e.target.value;
    if (EXAMPLES[key]) editor.setValue(EXAMPLES[key]);
  });

  // ── Game Theory Buttons ────────────────────────────────
  document.getElementById('btn-compute-nash').addEventListener('click', () => {
    if (!currentGraph) return;
    const results = computeNashEquilibria(currentGraph, currentPayoffs, actors);
    document.getElementById('nash-results').innerHTML = renderNashResults(results, actors);
    // Switch to Nash sub-tab
    activateSubTab('nash');
  });

  document.getElementById('btn-compute-mdp').addEventListener('click', () => {
    if (!currentGraph) return;
    const gamma = parseFloat(document.getElementById('setting-gamma').value) || 0.9;
    const threshold = parseFloat(document.getElementById('setting-threshold').value) || 0.001;
    const results = solveMDP(currentGraph, currentPayoffs, gamma, threshold);
    document.getElementById('mdp-results').innerHTML = renderMDPResults(results);
    activateSubTab('mdp');
  });

  // ── Category Theory Buttons ────────────────────────────
  document.getElementById('btn-verify-composition').addEventListener('click', () => {
    if (!currentGraph) return;
    const results = verifyComposition(currentGraph);
    document.getElementById('composition-results').innerHTML = renderCompositionResults(results);
  });

  document.getElementById('btn-apply-functor').addEventListener('click', () => {
    if (!currentGraph) return;
    const functorId = document.getElementById('functor-select').value;
    let customFunctor = null;

    if (functorId === 'custom') {
      try {
        customFunctor = JSON.parse(document.getElementById('custom-functor-json').value);
      } catch (e) {
        document.getElementById('functor-results').innerHTML =
          '<div class="result-card"><h5>Error</h5><p>Invalid JSON in custom functor definition</p></div>';
        return;
      }
    }

    const results = applyFunctor(currentGraph, functorId, customFunctor);
    document.getElementById('functor-results').innerHTML = renderFunctorResults(results);
  });

  // Show/hide custom functor textarea
  document.getElementById('functor-select').addEventListener('change', (e) => {
    const textarea = document.getElementById('custom-functor-json');
    textarea.hidden = e.target.value !== 'custom';
  });

  // ── Simulation Button ──────────────────────────────────
  document.getElementById('btn-run-sim').addEventListener('click', () => {
    if (!currentGraph) return;
    const iterations = parseInt(document.getElementById('sim-iterations').value) || 10000;
    const maxSteps = parseInt(document.getElementById('sim-max-steps').value) || 100;

    document.getElementById('sim-results').innerHTML = '<p>Running simulation...</p>';

    // Run async to not block UI
    requestAnimationFrame(() => {
      const results = runSimulation(currentGraph, currentPayoffs, iterations, maxSteps);
      document.getElementById('sim-results').innerHTML = renderSimulationResults(results);
    });
  });

  // ── n8n Buttons ────────────────────────────────────────
  document.getElementById('btn-n8n-push').addEventListener('click', async () => {
    if (!currentGraph) return;
    updateN8nClient();

    const workflow = graphToN8nWorkflow(currentGraph, 'Process Visualizer Workflow');
    const statusEl = document.getElementById('n8n-status');

    try {
      statusEl.innerHTML = '<span style="color: var(--warning)">Pushing to n8n...</span>';
      const result = await n8nClient.createWorkflow(workflow);
      statusEl.innerHTML = `<span style="color: var(--success)">Workflow created! ID: ${result.id}</span>`;
    } catch (err) {
      statusEl.innerHTML = `<span style="color: var(--error)">Error: ${err.message}</span>`;
    }
  });

  document.getElementById('btn-n8n-list').addEventListener('click', async () => {
    updateN8nClient();
    const statusEl = document.getElementById('n8n-status');
    const listEl = document.getElementById('n8n-workflow-list');

    try {
      statusEl.innerHTML = '<span style="color: var(--warning)">Fetching workflows...</span>';
      const result = await n8nClient.listWorkflows();
      const workflows = result.data || result;

      if (Array.isArray(workflows) && workflows.length > 0) {
        let html = '<div class="result-card"><h5>Existing Workflows</h5><ul>';
        for (const wf of workflows) {
          html += `<li><strong>${wf.name}</strong> (ID: ${wf.id}) — ${wf.active ? 'Active' : 'Inactive'}</li>`;
        }
        html += '</ul></div>';
        listEl.innerHTML = html;
      } else {
        listEl.innerHTML = '<p style="color: var(--text-dim)">No workflows found</p>';
      }
      statusEl.innerHTML = `<span style="color: var(--success)">Found ${Array.isArray(workflows) ? workflows.length : 0} workflows</span>`;
    } catch (err) {
      statusEl.innerHTML = `<span style="color: var(--error)">Error: ${err.message}</span>`;
      listEl.innerHTML = '';
    }
  });

  // ── Export/Import ──────────────────────────────────────
  document.getElementById('btn-export').addEventListener('click', () => {
    const text = editor.getValue();
    const blob = new Blob([text], { type: 'text/plain' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'diagram.mmd';
    a.click();
    URL.revokeObjectURL(a.href);
  });

  document.getElementById('btn-import').addEventListener('click', () => {
    document.getElementById('file-import').click();
  });

  document.getElementById('file-import').addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => editor.setValue(reader.result);
    reader.readAsText(file);
    e.target.value = '';
  });

  // ── Share ──────────────────────────────────────────────
  document.getElementById('btn-share').addEventListener('click', async () => {
    const text = editor.getValue();
    const encoded = btoa(encodeURIComponent(text));
    const url = `${window.location.origin}${window.location.pathname}#code=${encoded}`;

    try {
      await navigator.clipboard.writeText(url);
      alert('Shareable URL copied to clipboard!');
    } catch {
      prompt('Copy this URL:', url);
    }
  });

  // ── Load from URL hash ─────────────────────────────────
  if (window.location.hash.startsWith('#code=')) {
    try {
      const encoded = window.location.hash.substring(6);
      const decoded = decodeURIComponent(atob(encoded));
      editor.setValue(decoded);
    } catch (e) {
      console.warn('Failed to load diagram from URL:', e);
    }
  }

  // ── Settings ───────────────────────────────────────────
  document.getElementById('setting-actors').addEventListener('change', (e) => {
    actors = e.target.value.split(',').map(s => s.trim()).filter(Boolean);
    if (currentGraph) {
      currentPayoffs = initPayoffs(currentGraph, actors);
      updatePayoffEditor();
    }
  });

  // ── Payoff Editor Input Handling ───────────────────────
  document.getElementById('payoff-editor').addEventListener('input', (e) => {
    const input = e.target;
    if (!input.dataset.transition) return;

    const tid = input.dataset.transition;
    const p = currentPayoffs[tid];
    if (!p) return;

    if (input.dataset.actor) {
      p.payoffs[input.dataset.actor] = parseFloat(input.value) || 0;
    } else if (input.dataset.field === 'probability') {
      p.probability = parseFloat(input.value) || 0;
    } else if (input.dataset.field === 'cost') {
      p.cost = parseFloat(input.value) || 0;
    }
  });
});

// ── Helpers ────────────────────────────────────────────────
function onDiagramChange(text) {
  currentGraph = parseStateDiagram(text);
  currentPayoffs = initPayoffs(currentGraph, actors);
  updatePayoffEditor();
  updateN8nPreview();
}

function updatePayoffEditor() {
  if (!currentGraph) return;
  document.getElementById('payoff-editor').innerHTML =
    renderPayoffEditor(currentGraph, currentPayoffs, actors);
}

function updateN8nPreview() {
  if (!currentGraph) return;
  const workflow = graphToN8nWorkflow(currentGraph, 'Process Visualizer Workflow');
  document.getElementById('n8n-json').textContent = renderWorkflowPreview(workflow);
}

function updateN8nClient() {
  const url = document.getElementById('setting-n8n-url').value;
  const key = document.getElementById('setting-n8n-key').value;
  n8nClient = new N8nClient(url, key);
}

function activateSubTab(subtabId) {
  const parent = document.getElementById(`subtab-${subtabId}`).closest('.tab-content');
  parent.querySelectorAll('.sub-tab').forEach(t => t.classList.remove('active'));
  parent.querySelectorAll('.sub-content').forEach(c => c.classList.remove('active'));
  parent.querySelector(`[data-subtab="${subtabId}"]`).classList.add('active');
  document.getElementById(`subtab-${subtabId}`).classList.add('active');
}
