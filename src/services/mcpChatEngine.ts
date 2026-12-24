import { ChatMessage, LLMProvider, MCPServer } from '../types';
import { GEMINI_API_MODEL } from '../constants';

const MAX_TOOL_ROUNDS = 10;

interface DiscoveredTool {
  name: string;
  description: string;
  parameters: Record<string, any>;
  server: MCPServer;
}

const UNSUPPORTED_GEMINI_SCHEMA_KEYS = new Set([
  '$schema',
  '$defs',
  'definitions',
  'additionalProperties',
  'default',
  'title',
  'exclusiveMinimum',
  'exclusiveMaximum',
  'examples',
]);

function sanitizeSchemaForGemini(schema: any): Record<string, any> {
  if (!schema || typeof schema !== 'object') {
    return { type: 'object', properties: {} };
  }
  if (Array.isArray(schema.anyOf)) {
    const nonNull = schema.anyOf.filter((s: any) => s && s.type !== 'null');
    if (nonNull.length === 1) {
      const merged = sanitizeSchemaForGemini(nonNull[0]);
      if (schema.description && !merged.description) merged.description = schema.description;
      if (schema.anyOf.some((s: any) => s?.type === 'null')) merged.nullable = true;
      return merged;
    }
  }
  const copy: Record<string, any> = {};
  for (const [k, v] of Object.entries(schema)) {
    if (UNSUPPORTED_GEMINI_SCHEMA_KEYS.has(k)) continue;
    if (k === 'properties' && v && typeof v === 'object') {
      const props: Record<string, any> = {};
      for (const [pk, pv] of Object.entries(v as Record<string, any>)) {
        props[pk] = sanitizeSchemaForGemini(pv);
      }
      copy.properties = props;
    } else if (Array.isArray(v)) {
      copy[k] = v.map((item) => (item && typeof item === 'object' ? sanitizeSchemaForGemini(item) : item));
    } else if (v && typeof v === 'object') {
      copy[k] = sanitizeSchemaForGemini(v);
    } else {
      copy[k] = v;
    }
  }
  if (!copy.type && !copy.anyOf && !copy.oneOf && !copy.allOf) {
    copy.type = 'object';
  }
  return copy;
}

export async function discoverMcpTools(servers: MCPServer[]): Promise<DiscoveredTool[]> {
  const connected = servers.filter((s) => s.status === 'connected' && s.client);
  const discovered: DiscoveredTool[] = [];
  for (const server of connected) {
    try {
      const res = await server.client!.listTools();
      for (const t of res.tools || []) {
        discovered.push({
          name: t.name,
          description: t.description || `MCP tool ${t.name} from ${server.name}`,
          parameters: (t.inputSchema as Record<string, any>) || { type: 'object', properties: {} },
          server,
        });
      }
    } catch (err) {
      console.warn(`Failed to list tools from ${server.name}:`, err);
    }
  }
  return discovered;
}

async function executeMcpTool(tools: DiscoveredTool[], name: string, args: Record<string, any>): Promise<string> {
  const entry = tools.find((t) => t.name === name);
  if (!entry || !entry.server.client) {
    return JSON.stringify({ error: `Unknown MCP tool: ${name}` });
  }
  try {
    const res = await entry.server.client.callTool({ name, arguments: args || {} });
    const parts = Array.isArray(res?.content) ? res.content : [];
    const text = parts
      .map((p: any) => (p?.type === 'text' ? p.text : JSON.stringify(p)))
      .join('\n')
      .trim();
    return text || JSON.stringify(res);
  } catch (err: any) {
    return JSON.stringify({ error: err?.message || String(err) });
  }
}

export async function runMcpToolChat(params: {
  provider: LLMProvider;
  apiKey: string;
  messages: ChatMessage[];
  servers: MCPServer[];
}): Promise<{ reply: string; toolsUsed: string[] }> {
  const { provider, apiKey, messages, servers } = params;
  const tools = await discoverMcpTools(servers);
  const serverNames = servers.filter((s) => s.status === 'connected').map((s) => s.name).join(', ');
  const systemPrompt = [
    `You are an AI Assistant connected via Model Context Protocol (MCP) to: ${serverNames || 'MCP server'}.`,
    `Available MCP tools (${tools.length}): ${tools.map((t) => t.name).join(', ') || 'none'}.`,
    'Always call the relevant MCP tools before answering with data or metrics from the connected server.',
    'Format responses cleanly using Markdown headings, bullet lists, and tables.',
    'Answer in the same language the user asks in.',
  ].join(' ');

  const convo = messages.filter((m) => m.sender === 'user' || m.sender === 'bot');
  const toolsUsed: string[] = [];

  if (provider === 'gemini') {
    const contents: any[] = convo.map((m) => ({
      role: m.sender === 'bot' ? 'model' : 'user',
      parts: [{ text: m.text }],
    }));
    const fnDecls = tools.map((t) => ({
      name: t.name,
      description: t.description,
      parameters: sanitizeSchemaForGemini(t.parameters),
    }));
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_API_MODEL}:generateContent?key=${encodeURIComponent(apiKey)}`;

    for (let round = 0; round <= MAX_TOOL_ROUNDS; round++) {
      const allowTools = round < MAX_TOOL_ROUNDS && fnDecls.length > 0;
      if (!allowTools && round === MAX_TOOL_ROUNDS) {
        contents.push({
          role: 'user',
          parts: [{ text: 'Tool call limit reached. Synthesize a complete, well-structured final answer now using the tool outputs already gathered.' }],
        });
      }
      const resp = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: systemPrompt }] },
          contents,
          ...(allowTools ? { tools: [{ functionDeclarations: fnDecls }] } : {}),
        }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data?.error?.message || `Gemini HTTP ${resp.status}`);
      const parts = data?.candidates?.[0]?.content?.parts || [];
      const fnCalls = allowTools ? parts.filter((p: any) => p.functionCall) : [];
      if (fnCalls.length === 0) {
        const text = parts.map((p: any) => p.text || '').join('\n').trim();
        return { reply: text || '(Empty response)', toolsUsed };
      }
      contents.push({ role: 'model', parts });
      const fnResponses = [];
      for (const p of fnCalls) {
        const fc = p.functionCall;
        toolsUsed.push(fc.name);
        const result = await executeMcpTool(tools, fc.name, fc.args || {});
        fnResponses.push({ functionResponse: { name: fc.name, response: { result } } });
      }
      contents.push({ role: 'user', parts: fnResponses });
    }
    return { reply: '(Empty response)', toolsUsed };
  }

  if (provider === 'openai') {
    const oaMessages: any[] = [
      { role: 'system', content: systemPrompt },
      ...convo.map((m) => ({ role: m.sender === 'bot' ? 'assistant' : 'user', content: m.text })),
    ];
    const oaTools = tools.map((t) => ({
      type: 'function',
      function: { name: t.name, description: t.description, parameters: t.parameters },
    }));

    for (let round = 0; round <= MAX_TOOL_ROUNDS; round++) {
      const allowTools = round < MAX_TOOL_ROUNDS && oaTools.length > 0;
      if (!allowTools && round === MAX_TOOL_ROUNDS) {
        oaMessages.push({
          role: 'user',
          content: 'Tool call limit reached. Synthesize a complete, well-structured final answer now using the tool outputs already gathered.',
        });
      }
      const resp = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
        body: JSON.stringify({
          model: 'gpt-4o-mini',
          messages: oaMessages,
          ...(allowTools ? { tools: oaTools } : {}),
        }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data?.error?.message || `OpenAI HTTP ${resp.status}`);
      const msg = data?.choices?.[0]?.message;
      if (!msg) return { reply: '(Empty response)', toolsUsed };
      const toolCalls = allowTools ? msg.tool_calls || [] : [];
      if (toolCalls.length === 0) {
        return { reply: (msg.content || '').trim() || '(Empty response)', toolsUsed };
      }
      oaMessages.push(msg);
      for (const tc of toolCalls) {
        let args: Record<string, any> = {};
        try { args = JSON.parse(tc.function.arguments || '{}'); } catch (_) {}
        toolsUsed.push(tc.function.name);
        const result = await executeMcpTool(tools, tc.function.name, args);
        oaMessages.push({ role: 'tool', tool_call_id: tc.id, content: result });
      }
    }
    return { reply: '(Empty response)', toolsUsed };
  }

  // Claude
  const claudeMsgs: any[] = convo.map((m) => ({
    role: m.sender === 'bot' ? 'assistant' : 'user',
    content: m.text,
  }));
  const claudeTools = tools.map((t) => ({
    name: t.name,
    description: t.description,
    input_schema: t.parameters,
  }));

  for (let round = 0; round <= MAX_TOOL_ROUNDS; round++) {
    const allowTools = round < MAX_TOOL_ROUNDS && claudeTools.length > 0;
    if (!allowTools && round === MAX_TOOL_ROUNDS) {
      claudeMsgs.push({
        role: 'user',
        content: 'Tool call limit reached. Synthesize a complete, well-structured final answer now using the tool outputs already gathered.',
      });
    }
    const resp = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01',
        'anthropic-dangerous-direct-browser-access': 'true',
      },
      body: JSON.stringify({
        model: 'claude-sonnet-4-20250514',
        max_tokens: 1536,
        system: systemPrompt,
        messages: claudeMsgs,
        ...(allowTools ? { tools: claudeTools } : {}),
      }),
    });
    const data = await resp.json();
    if (!resp.ok) throw new Error(data?.error?.message || `Claude HTTP ${resp.status}`);
    const content = data?.content || [];
    const uses = allowTools ? content.filter((b: any) => b.type === 'tool_use') : [];
    if (uses.length === 0) {
      const text = content.filter((b: any) => b.type === 'text').map((b: any) => b.text).join('\n').trim();
      return { reply: text || '(Empty response)', toolsUsed };
    }
    claudeMsgs.push({ role: 'assistant', content });
    const toolResults = [];
    for (const u of uses) {
      toolsUsed.push(u.name);
      const result = await executeMcpTool(tools, u.name, u.input || {});
      toolResults.push({ type: 'tool_result', tool_use_id: u.id, content: result });
    }
    claudeMsgs.push({ role: 'user', content: toolResults });
  }
  return { reply: '(Empty response)', toolsUsed };
}
