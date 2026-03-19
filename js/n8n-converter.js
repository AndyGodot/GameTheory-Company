/**
 * Graph → n8n Workflow JSON Converter
 * Converts a parsed mermaid state diagram into an n8n-compatible workflow.
 */

/**
 * Convert a parsed graph to n8n workflow JSON.
 * @param {Object} graph - Parsed state diagram { states, transitions, initialState }
 * @param {string} workflowName - Name for the n8n workflow
 * @returns {Object} n8n workflow JSON
 */
export function graphToN8nWorkflow(graph, workflowName = 'State Machine Workflow') {
  const nodes = [];
  const connections = {};

  // Grid layout settings
  const gridX = 250;
  const gridY = 180;
  const startX = 100;
  const startY = 300;

  // Position states in a grid layout
  const statePositions = {};
  const cols = Math.ceil(Math.sqrt(graph.states.length));

  graph.states.forEach((state, i) => {
    const col = i % cols;
    const row = Math.floor(i / cols);
    statePositions[state.id] = [
      startX + gridX + col * gridX,
      startY + row * gridY
    ];
  });

  // Add manual trigger node
  const triggerNode = {
    id: generateId(),
    name: 'Start',
    type: 'n8n-nodes-base.manualTrigger',
    typeVersion: 1,
    position: [startX, startY],
    parameters: {}
  };
  nodes.push(triggerNode);

  // Add a Function node for each state
  const stateNodeMap = {};
  for (const state of graph.states) {
    const pos = statePositions[state.id];
    const node = {
      id: generateId(),
      name: state.label || state.id,
      type: 'n8n-nodes-base.code',
      typeVersion: 2,
      position: pos,
      parameters: {
        jsCode: generateStateCode(state, graph)
      }
    };
    nodes.push(node);
    stateNodeMap[state.id] = node;
  }

  // Connect trigger to initial state
  if (graph.initialState && stateNodeMap[graph.initialState]) {
    connections['Start'] = {
      main: [[{
        node: stateNodeMap[graph.initialState].name,
        type: 'main',
        index: 0
      }]]
    };
  }

  // Build connections from transitions
  for (const state of graph.states) {
    const outgoing = graph.transitions.filter(
      t => t.from === state.id && t.from !== '[*]'
    );

    if (outgoing.length === 0) continue;

    const sourceNode = stateNodeMap[state.id];
    if (!sourceNode) continue;

    // If multiple outgoing transitions, use a Switch/Router pattern
    if (outgoing.length > 1) {
      // Add an IF/Switch node for routing
      const routerNode = {
        id: generateId(),
        name: `Route_${state.id}`,
        type: 'n8n-nodes-base.switch',
        typeVersion: 3,
        position: [
          sourceNode.position[0] + gridX / 2,
          sourceNode.position[1]
        ],
        parameters: {
          rules: {
            rules: outgoing.map((t, idx) => ({
              outputKey: `output_${idx}`,
              conditions: {
                conditions: [{
                  leftValue: `={{ $json.nextState }}`,
                  rightValue: t.to,
                  operator: { type: 'string', operation: 'equals' }
                }]
              }
            }))
          }
        }
      };
      nodes.push(routerNode);

      // Connect state → router
      connections[sourceNode.name] = {
        main: [[{
          node: routerNode.name,
          type: 'main',
          index: 0
        }]]
      };

      // Connect router outputs → target states
      const routerOutputs = outgoing.map((t, idx) => {
        const targetNode = stateNodeMap[t.to];
        return targetNode ? [{
          node: targetNode.name,
          type: 'main',
          index: 0
        }] : [];
      });

      connections[routerNode.name] = {
        main: routerOutputs
      };
    } else {
      // Single outgoing transition — direct connection
      const targetNode = stateNodeMap[outgoing[0].to];
      if (targetNode) {
        connections[sourceNode.name] = {
          main: [[{
            node: targetNode.name,
            type: 'main',
            index: 0
          }]]
        };
      }
    }
  }

  return {
    name: workflowName,
    nodes,
    connections,
    settings: {
      executionOrder: 'v1'
    }
  };
}

function generateStateCode(state, graph) {
  const outgoing = graph.transitions.filter(t => t.from === state.id && t.from !== '[*]');

  let code = `// State: ${state.label || state.id}\n`;
  code += `// Available transitions:\n`;

  for (const t of outgoing) {
    code += `//   → ${t.to}: ${t.label}\n`;
  }

  code += `\nconst currentState = '${state.id}';\n`;
  code += `const item = $input.first().json;\n\n`;

  if (outgoing.length > 0) {
    code += `// Determine next state based on input conditions\n`;
    code += `let nextState = '${outgoing[0].to}'; // Default transition\n\n`;

    for (let i = 1; i < outgoing.length; i++) {
      const t = outgoing[i];
      code += `// if (item.condition === '${t.label}') nextState = '${t.to}';\n`;
    }

    code += `\nreturn [{ json: { ...item, currentState, nextState, timestamp: new Date().toISOString() } }];`;
  } else {
    code += `// Terminal state — no outgoing transitions\n`;
    code += `return [{ json: { ...item, currentState, status: 'completed', timestamp: new Date().toISOString() } }];`;
  }

  return code;
}

function generateId() {
  return crypto.randomUUID ? crypto.randomUUID() :
    'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
      const r = Math.random() * 16 | 0;
      return (c === 'x' ? r : (r & 0x3 | 0x8)).toString(16);
    });
}

/**
 * Render n8n workflow preview as formatted JSON.
 */
export function renderWorkflowPreview(workflow) {
  return JSON.stringify(workflow, null, 2);
}
