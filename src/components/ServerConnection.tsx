import React, { useState } from 'react';
import { MCPServer, MCPConnectionStatus } from '../types';
import { ServerIcon, LoadingSpinnerIcon, TrashIcon, PlusCircleIcon, KeyIcon } from '../constants';

interface ServerConnectionProps {
  servers: MCPServer[];
  onAddServer: (name: string, url: string, bearerToken?: string) => void;
  onUpdateServer: (id: string, name: string, url: string, bearerToken?: string) => void;
  onRemoveServer: (id: string) => void;
  onConnectToServer: (id: string) => void;
  serversLoadedFromStorage: boolean;
}

const ServerConnection: React.FC<ServerConnectionProps> = ({
  servers,
  onAddServer,
  onUpdateServer,
  onRemoveServer,
  onConnectToServer,
  serversLoadedFromStorage,
}) => {
  const [showAddForm, setShowAddForm] = useState(servers.length === 0);
  const [newServerName, setNewServerName] = useState<string>('');
  const [newServerUrl, setNewServerUrl] = useState<string>('');
  const [newServerBearerToken, setNewServerBearerToken] = useState<string>('');
  const [addServerError, setAddServerError] = useState<string>('');

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editUrl, setEditUrl] = useState('');
  const [editToken, setEditToken] = useState('');
  const [editError, setEditError] = useState('');

  const validateUrl = (url: string) => {
    try {
      const parsed = new URL(url.trim());
      return parsed.protocol === 'http:' || parsed.protocol === 'https:';
    } catch {
      return false;
    }
  };

  const handleAddSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newServerName.trim() || !newServerUrl.trim()) {
      setAddServerError('Server name and URL cannot be empty.');
      return;
    }
    if (!validateUrl(newServerUrl)) {
      setAddServerError('Invalid URL. Include http:// or https:// (e.g., http://localhost:8001/mcp).');
      return;
    }
    setAddServerError('');
    onAddServer(newServerName.trim(), newServerUrl.trim(), newServerBearerToken.trim() || undefined);
    setNewServerName('');
    setNewServerUrl('');
    setNewServerBearerToken('');
    setShowAddForm(false);
  };

  const startEdit = (server: MCPServer) => {
    setEditingId(server.id);
    setEditName(server.name);
    setEditUrl(server.url);
    setEditToken(server.bearerToken || '');
    setEditError('');
  };

  const saveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingId) return;
    if (!editName.trim() || !editUrl.trim()) {
      setEditError('Name and URL are required.');
      return;
    }
    if (!validateUrl(editUrl)) {
      setEditError('Invalid URL. Include http:// or https://');
      return;
    }
    onUpdateServer(editingId, editName, editUrl, editToken);
    setEditingId(null);
    setEditError('');
  };

  const fillTemplate = (name: string, url: string) => {
    setNewServerName(name);
    setNewServerUrl(url);
    setAddServerError('');
    setShowAddForm(true);
  };

  const statusBadge = (status: MCPConnectionStatus) => {
    switch (status) {
      case 'connected':
        return 'bg-emerald-50 text-emerald-700 border-emerald-200';
      case 'connecting':
        return 'bg-amber-50 text-amber-700 border-amber-200';
      case 'error':
        return 'bg-red-50 text-red-700 border-red-200';
      default:
        return 'bg-slate-100 text-slate-600 border-slate-200';
    }
  };

  if (!serversLoadedFromStorage) {
    return (
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm flex items-center gap-2 text-sm text-slate-600">
        <LoadingSpinnerIcon className="h-4 w-4 text-[#173A82]" />
        <span>Loading saved MCP servers...</span>
      </section>
    );
  }

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="mb-4 flex items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
          <ServerIcon className="h-4 w-4 text-[#173A82]" />
          <span>MCP Servers</span>
        </h2>
        <button
          type="button"
          onClick={() => setShowAddForm((prev) => !prev)}
          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:border-[#173A82] hover:text-[#173A82] transition-colors cursor-pointer"
        >
          <PlusCircleIcon className="h-3.5 w-3.5" />
          {showAddForm ? 'Close' : 'Add Server'}
        </button>
      </div>

      {servers.length === 0 && !showAddForm && (
        <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 p-4 text-center text-xs text-slate-500">
          No MCP servers configured yet. Click <strong>Add Server</strong> to enter your Streamable HTTP endpoint.
        </div>
      )}

      {servers.length > 0 && (
        <div className="space-y-3 mb-4">
          {servers.map((server) => (
            <div key={server.id} className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
              {editingId === server.id ? (
                <form onSubmit={saveEdit} className="space-y-2.5">
                  <input
                    type="text"
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    placeholder="Server name"
                    className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-[#173A82] focus:outline-none"
                  />
                  <input
                    type="url"
                    value={editUrl}
                    onChange={(e) => setEditUrl(e.target.value)}
                    placeholder="http://localhost:8001/mcp"
                    className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-mono text-slate-900 focus:border-[#173A82] focus:outline-none"
                  />
                  <input
                    type="password"
                    value={editToken}
                    onChange={(e) => setEditToken(e.target.value)}
                    placeholder="Bearer token (optional)"
                    autoComplete="off"
                    className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-[#173A82] focus:outline-none"
                  />
                  {editError && <p className="text-[11px] font-medium text-red-600">{editError}</p>}
                  <div className="flex gap-2">
                    <button
                      type="submit"
                      className="flex-1 rounded-lg bg-[#39AC60] px-2.5 py-1.5 text-xs font-bold text-white hover:bg-emerald-700 cursor-pointer"
                    >
                      Save
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingId(null)}
                      className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-100 cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              ) : (
                <>
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="text-sm font-bold text-slate-900 truncate">{server.name}</h3>
                        <span className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${statusBadge(server.status)}`}>
                          {server.status}
                        </span>
                      </div>
                      <p className="mt-0.5 text-[11px] text-slate-500 break-all font-mono">{server.url}</p>
                      {server.bearerToken && (
                        <p className="mt-1 inline-flex items-center gap-1 text-[10px] font-medium text-slate-500">
                          <KeyIcon className="h-3 w-3 text-amber-500" /> Bearer token configured
                        </p>
                      )}
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => startEdit(server)}
                        className="rounded-md border border-slate-200 bg-white px-2 py-1 text-[11px] font-semibold text-slate-600 hover:border-[#173A82] hover:text-[#173A82] transition-colors cursor-pointer"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => onRemoveServer(server.id)}
                        className="rounded-md p-1 text-slate-400 hover:bg-red-50 hover:text-red-600 transition-colors cursor-pointer"
                        aria-label={`Remove ${server.name}`}
                      >
                        <TrashIcon className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  {server.statusMessage && (
                    <p className={`mt-2 text-[11px] ${server.status === 'error' ? 'text-red-600' : 'text-slate-600'}`}>
                      {server.statusMessage}
                    </p>
                  )}

                  {server.status === 'error' && (
                    <p className="mt-1 text-[10px] text-slate-500">
                      Tip: verify the server is running, CORS allows this origin, and the Bearer token (if required) is valid. Click <strong>Edit</strong> to adjust the URL.
                    </p>
                  )}

                  <button
                    type="button"
                    onClick={() => onConnectToServer(server.id)}
                    disabled={server.status === 'connecting'}
                    className="mt-2.5 flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#173A82] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#102a60] disabled:opacity-60 transition-colors cursor-pointer"
                  >
                    {server.status === 'connecting' && <LoadingSpinnerIcon className="h-3.5 w-3.5 text-white" />}
                    {server.status === 'connected' ? 'Reconnect' : server.status === 'connecting' ? 'Connecting...' : 'Connect'}
                  </button>
                </>
              )}
            </div>
          ))}
        </div>
      )}

      {showAddForm && (
        <form onSubmit={handleAddSubmit} className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-3.5">
          <div>
            <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
              Prefill URL Template (edit before saving)
            </p>
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => fillTemplate('Wrapper Memory (Local)', 'http://localhost:8001/mcp')}
                className="rounded-full border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:border-[#173A82] hover:text-[#173A82] cursor-pointer"
              >
                Local (:8001/mcp)
              </button>
              <button
                type="button"
                onClick={() => fillTemplate('LAU Quant Engine', 'https://lau-quant-engine.com/mcp')}
                className="rounded-full border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:border-[#173A82] hover:text-[#173A82] cursor-pointer"
              >
                LAU Quant (/mcp)
              </button>
            </div>
          </div>

          <div>
            <label htmlFor="newServerName" className="mb-1 block text-xs font-semibold text-slate-600">
              Server Name
            </label>
            <input
              type="text"
              id="newServerName"
              value={newServerName}
              onChange={(e) => setNewServerName(e.target.value)}
              placeholder="e.g., My MCP Server"
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 focus:border-[#173A82] focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="newServerUrl" className="mb-1 block text-xs font-semibold text-slate-600">
              Streamable HTTP URL
            </label>
            <input
              type="url"
              id="newServerUrl"
              value={newServerUrl}
              onChange={(e) => setNewServerUrl(e.target.value)}
              placeholder="http://localhost:8001/mcp"
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-mono text-slate-900 focus:border-[#173A82] focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="newServerBearerToken" className="mb-1 block text-xs font-semibold text-slate-600">
              Bearer Token (Optional)
            </label>
            <input
              type="password"
              id="newServerBearerToken"
              value={newServerBearerToken}
              onChange={(e) => setNewServerBearerToken(e.target.value)}
              placeholder="Optional authentication token"
              autoComplete="off"
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 focus:border-[#173A82] focus:outline-none"
            />
          </div>

          {addServerError && <p className="text-xs font-medium text-red-600">{addServerError}</p>}

          <button
            type="submit"
            className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#39AC60] px-3 py-2 text-xs font-bold text-white hover:bg-emerald-700 transition-colors cursor-pointer"
          >
            <PlusCircleIcon className="h-4 w-4" />
            Save MCP Server
          </button>
        </form>
      )}
    </section>
  );
};

export default ServerConnection;
