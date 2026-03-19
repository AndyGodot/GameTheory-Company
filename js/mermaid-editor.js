/**
 * Mermaid Editor - Live preview with debounced rendering
 */

let renderCounter = 0;

export function initMermaidEditor(inputEl, previewEl, statusEl, onChange) {
  // Initialize mermaid
  window.mermaid.initialize({
    startOnLoad: false,
    theme: 'dark',
    securityLevel: 'loose',
    stateDiagram: { useMaxWidth: true }
  });

  let debounceTimer = null;

  function handleInput() {
    clearTimeout(debounceTimer);
    debounceTimer = setTimeout(() => {
      renderDiagram(inputEl.value, previewEl, statusEl);
      if (onChange) onChange(inputEl.value);
    }, 500);
  }

  inputEl.addEventListener('input', handleInput);

  // Handle tab key in textarea
  inputEl.addEventListener('keydown', (e) => {
    if (e.key === 'Tab') {
      e.preventDefault();
      const start = inputEl.selectionStart;
      const end = inputEl.selectionEnd;
      inputEl.value = inputEl.value.substring(0, start) + '    ' + inputEl.value.substring(end);
      inputEl.selectionStart = inputEl.selectionEnd = start + 4;
      handleInput();
    }
  });

  return {
    setValue(text) {
      inputEl.value = text;
      renderDiagram(text, previewEl, statusEl);
      if (onChange) onChange(text);
    },
    getValue() {
      return inputEl.value;
    },
    render() {
      renderDiagram(inputEl.value, previewEl, statusEl);
    }
  };
}

async function renderDiagram(text, previewEl, statusEl) {
  if (!text.trim()) {
    previewEl.innerHTML = '<p style="color: var(--text-dim)">Enter a mermaid diagram to preview</p>';
    statusEl.textContent = '';
    statusEl.className = '';
    return;
  }

  try {
    renderCounter++;
    const id = `mermaid-render-${renderCounter}`;
    const { svg } = await window.mermaid.render(id, text);
    previewEl.innerHTML = svg;
    statusEl.textContent = 'Diagram rendered successfully';
    statusEl.className = 'ok';
  } catch (err) {
    statusEl.textContent = `Parse error: ${err.message || err}`;
    statusEl.className = 'error';
    // Remove any error elements mermaid may have injected
    const errEl = document.getElementById(`dmermaid-render-${renderCounter}`);
    if (errEl) errEl.remove();
  }
}
