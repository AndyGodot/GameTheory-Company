/**
 * n8n REST API Client
 * Communicates with a local n8n instance to manage workflows.
 */

export class N8nClient {
  constructor(baseUrl = 'http://localhost:5678', apiKey = '') {
    this.baseUrl = baseUrl.replace(/\/$/, '');
    this.apiKey = apiKey;
  }

  get headers() {
    const h = { 'Content-Type': 'application/json' };
    if (this.apiKey) h['X-N8N-API-KEY'] = this.apiKey;
    return h;
  }

  async listWorkflows() {
    const res = await fetch(`${this.baseUrl}/api/v1/workflows`, {
      headers: this.headers
    });
    if (!res.ok) throw new Error(`n8n API error: ${res.status} ${res.statusText}`);
    return res.json();
  }

  async createWorkflow(workflowJson) {
    const res = await fetch(`${this.baseUrl}/api/v1/workflows`, {
      method: 'POST',
      headers: this.headers,
      body: JSON.stringify(workflowJson)
    });
    if (!res.ok) {
      const text = await res.text();
      throw new Error(`n8n API error: ${res.status} ${text}`);
    }
    return res.json();
  }

  async getWorkflow(id) {
    const res = await fetch(`${this.baseUrl}/api/v1/workflows/${encodeURIComponent(id)}`, {
      headers: this.headers
    });
    if (!res.ok) throw new Error(`n8n API error: ${res.status} ${res.statusText}`);
    return res.json();
  }

  async updateWorkflow(id, workflowJson) {
    const res = await fetch(`${this.baseUrl}/api/v1/workflows/${encodeURIComponent(id)}`, {
      method: 'PUT',
      headers: this.headers,
      body: JSON.stringify(workflowJson)
    });
    if (!res.ok) throw new Error(`n8n API error: ${res.status} ${res.statusText}`);
    return res.json();
  }

  async activateWorkflow(id) {
    const res = await fetch(`${this.baseUrl}/api/v1/workflows/${encodeURIComponent(id)}/activate`, {
      method: 'PATCH',
      headers: this.headers
    });
    if (!res.ok) throw new Error(`n8n API error: ${res.status} ${res.statusText}`);
    return res.json();
  }
}
