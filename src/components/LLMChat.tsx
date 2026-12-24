import React from 'react';
import ReactMarkdown from 'react-markdown';
import { ApiKeys, ChatMessage, LLMProvider, MCPServer, LLMService } from '../types';
import { LoadingSpinnerIcon, OpenAiIcon, ClaudeIcon, GeminiIcon, BrainIcon } from '../constants';
import { createReactAgent } from "@langchain/langgraph/prebuilt";
import { useChat } from '../hooks/useChat';

interface LLMChatProps {
  apiKeys: ApiKeys;
  activeProvider: LLMProvider;
  mcpServers: MCPServer[];
  keysLoadedFromStorage: boolean;
  langchainAgent: ReturnType<typeof createReactAgent> | null;
  activeLLMService: LLMService | null;
}

const STARTER_PROMPTS = [
  'What MCP tools are currently available?',
  'Explain how Model Context Protocol (MCP) works.',
  'Summarize my connected workspace.',
];

const LLMChat: React.FC<LLMChatProps> = ({
  apiKeys,
  activeProvider,
  mcpServers,
  keysLoadedFromStorage,
  langchainAgent,
  activeLLMService,
}) => {
  const { messages, input, setInput, isLoading, handleSend, clearChat, messagesEndRef, chatContainerRef } = useChat({
    apiKeys,
    activeProvider,
    mcpServers,
    keysLoadedFromStorage,
    langchainAgent,
    activeLLMService,
  });

  const isCurrentProviderEffectivelyAvailable = activeLLMService?.isAvailable(apiKeys[activeProvider]) || false;
  const connectedCount = mcpServers.filter((s) => s.status === 'connected').length;

  const getBubbleClasses = (sender: ChatMessage['sender']) => {
    switch (sender) {
      case 'user':
        return 'bg-[#173A82] text-white self-end rounded-2xl rounded-br-sm';
      case 'bot':
        return 'bg-slate-50 text-slate-800 border border-slate-200 self-start rounded-2xl rounded-bl-sm';
      case 'system':
        return 'bg-slate-100 text-slate-500 self-center text-[11px] font-medium px-3 py-1 rounded-full text-center';
      case 'error':
        return 'bg-red-50 text-red-700 border border-red-200 self-start rounded-xl';
      default:
        return 'bg-slate-100 text-slate-800 self-start rounded-xl';
    }
  };

  const getPlaceholderText = () => {
    if (!keysLoadedFromStorage) return 'Loading API keys...';
    if (langchainAgent) return 'Ask your MCP agent anything...';
    const providerName = activeProvider.charAt(0).toUpperCase() + activeProvider.slice(1);
    if (isCurrentProviderEffectivelyAvailable) return `Message ${providerName}...`;
    return `Enter your ${providerName} API key on the left to start`;
  };

  const ProviderIcon = () => {
    if (langchainAgent) return <BrainIcon className="h-5 w-5 text-[#39AC60]" />;
    switch (activeProvider) {
      case 'gemini':
        return <GeminiIcon className="h-5 w-5 text-[#173A82]" />;
      case 'openai':
        return <OpenAiIcon className="h-5 w-5 text-[#173A82]" />;
      case 'claude':
        return <ClaudeIcon className="h-5 w-5 text-[#173A82]" />;
      default:
        return <BrainIcon className="h-5 w-5 text-[#173A82]" />;
    }
  };

  const providerTitleName =
    langchainAgent || connectedCount > 0
      ? `MCP Agent (${activeProvider.charAt(0).toUpperCase() + activeProvider.slice(1)})`
      : activeProvider.charAt(0).toUpperCase() + activeProvider.slice(1);

  const isInputDisabled =
    isLoading ||
    !keysLoadedFromStorage ||
    (!langchainAgent && !isCurrentProviderEffectivelyAvailable && connectedCount === 0);

  const isSendButtonDisabled = isInputDisabled || !input.trim();

  return (
    <section className="flex h-[76vh] max-h-[820px] min-h-[460px] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50/70 px-5 py-3.5">
        <div className="flex items-center gap-2.5">
          <ProviderIcon />
          <div>
            <h2 className="text-sm font-bold text-slate-900 sm:text-base">
              Chat with {providerTitleName}
            </h2>
            <p className="text-[11px] text-slate-500">
              {connectedCount > 0
                ? `${connectedCount} MCP server${connectedCount > 1 ? 's' : ''} connected`
                : 'Direct LLM mode · Connect an MCP server on the left for tool use'}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={clearChat}
            disabled={isLoading || messages.length <= 1}
            title="Clear conversation"
            className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-600 hover:border-[#173A82] hover:text-[#173A82] disabled:cursor-not-allowed disabled:opacity-45 transition-colors cursor-pointer"
          >
            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.8} stroke="currentColor" className="h-3.5 w-3.5">
              <path strokeLinecap="round" strokeLinejoin="round" d="M16.023 9.348h4.992v-.001M2.985 19.644v-4.992m0 0h4.992m-4.993 0l3.181 3.183a8.25 8.25 0 0013.803-3.7M4.031 9.865a8.25 8.25 0 0113.803-3.7l3.181 3.182m0-4.991v4.99" />
            </svg>
            Refresh
          </button>
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold ${
              isCurrentProviderEffectivelyAvailable
                ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                : 'border-amber-200 bg-amber-50 text-amber-700'
            }`}
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                isCurrentProviderEffectivelyAvailable ? 'bg-[#39AC60]' : 'bg-amber-500'
              }`}
            />
            {isCurrentProviderEffectivelyAvailable ? 'Token Active' : 'Token Needed'}
          </span>
        </div>
      </div>

      {!keysLoadedFromStorage ? (
        <div className="flex flex-1 items-center justify-center gap-2 text-sm text-slate-500">
          <LoadingSpinnerIcon className="h-5 w-5 text-[#173A82]" />
          <span>Loading API keys...</span>
        </div>
      ) : (
        <>
          <div
            ref={chatContainerRef}
            className="flex-1 space-y-3 overflow-y-auto p-4 sm:p-5 custom-scrollbar min-h-0"
          >
            {messages.length <= 1 && (
              <div className="mb-3 rounded-xl border border-slate-200 bg-slate-50 p-4">
                <p className="text-xs font-semibold text-slate-700">Quick Starters</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {STARTER_PROMPTS.map((q) => (
                    <button
                      key={q}
                      type="button"
                      disabled={isInputDisabled}
                      onClick={() => setInput(q)}
                      className="rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-medium text-slate-700 hover:border-[#173A82] hover:text-[#173A82] disabled:opacity-50 transition-colors cursor-pointer"
                    >
                      {q}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex ${
                  msg.sender === 'user'
                    ? 'justify-end'
                    : msg.sender === 'system'
                      ? 'justify-center'
                      : 'justify-start'
                }`}
              >
                <div
                  className={`min-w-0 max-w-[92%] sm:max-w-[82%] overflow-hidden px-4 py-2.5 shadow-xs ${getBubbleClasses(msg.sender)}`}
                  style={{
                    whiteSpace: msg.sender === 'bot' ? 'normal' : 'pre-wrap',
                    overflowWrap: 'anywhere',
                    wordBreak: 'break-word',
                  }}
                >
                  <div className="min-w-0 text-sm leading-relaxed">
                    {msg.sender === 'bot' && msg.text === '' ? (
                      <span className="inline-flex items-center gap-1 py-1">
                        <span className="h-1.5 w-1.5 rounded-full bg-[#173A82] animate-bounce" />
                        <span className="h-1.5 w-1.5 rounded-full bg-[#173A82] animate-bounce [animation-delay:0.15s]" />
                        <span className="h-1.5 w-1.5 rounded-full bg-[#173A82] animate-bounce [animation-delay:0.3s]" />
                      </span>
                    ) : msg.sender === 'bot' ? (
                      <div className="prose prose-sm prose-slate max-w-none min-w-0 space-y-2 [&>*:first-child]:mt-0 [&>*:last-child]:mb-0">
                        {msg.toolsUsed && msg.toolsUsed.length > 0 && (
                          <div className="mb-2 flex flex-wrap gap-1.5">
                            {Array.from(new Set(msg.toolsUsed)).map((t) => (
                              <span
                                key={t}
                                className="inline-flex items-center rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 font-mono text-[10px] font-semibold text-emerald-700"
                              >
                                Tool: {t}
                              </span>
                            ))}
                          </div>
                        )}
                        <ReactMarkdown
                          components={{
                            a: (props) => (
                              <a
                                {...props}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="font-medium text-[#173A82] underline hover:text-[#39AC60]"
                              >
                                {props.children}
                              </a>
                            ),
                            table: (props) => (
                              <div className="my-2 w-full max-w-full overflow-x-auto rounded-lg border border-slate-200">
                                <table className="w-full border-collapse text-xs" {...props} />
                              </div>
                            ),
                            th: (props) => (
                              <th className="border border-slate-200 bg-slate-100 px-2.5 py-1.5 text-left font-bold text-[#173A82]" {...props} />
                            ),
                            td: (props) => (
                              <td className="border border-slate-200 px-2.5 py-1.5 align-top" {...props} />
                            ),
                            pre: (props) => (
                              <pre className="my-2 max-w-full overflow-x-auto whitespace-pre-wrap break-words rounded-lg bg-slate-900 p-3 font-mono text-xs text-slate-100" {...props} />
                            ),
                            code: (props) => (
                              <code className="rounded bg-slate-200/80 px-1 py-0.5 font-mono text-[0.82em]" {...props} />
                            ),
                            ul: (props) => <ul className="my-1.5 list-disc space-y-1 pl-5" {...props} />,
                            ol: (props) => <ol className="my-1.5 list-decimal space-y-1 pl-5" {...props} />,
                          }}
                        >
                          {msg.text}
                        </ReactMarkdown>
                      </div>
                    ) : (
                      msg.text
                    )}
                  </div>
                  {msg.sender !== 'system' && (
                    <p
                      className={`mt-1 text-right text-[10px] ${
                        msg.sender === 'user' ? 'text-white/75' : 'text-slate-400'
                      }`}
                    >
                      {msg.timestamp.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}
                    </p>
                  )}
                </div>
              </div>
            ))}
            <div ref={messagesEndRef} />
          </div>

          <div className="border-t border-slate-200 bg-slate-50/70 p-3.5 sm:p-4">
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && !isSendButtonDisabled && handleSend()}
                placeholder={getPlaceholderText()}
                disabled={isInputDisabled}
                className="flex-1 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm text-slate-900 focus:border-[#173A82] focus:outline-none focus:ring-2 focus:ring-[#173A82]/15 disabled:opacity-60"
              />
              <button
                type="button"
                onClick={handleSend}
                disabled={isSendButtonDisabled}
                className="inline-flex min-w-[88px] items-center justify-center rounded-xl bg-[#173A82] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#102a60] disabled:cursor-not-allowed disabled:opacity-50 transition-colors cursor-pointer"
              >
                {isLoading ? <LoadingSpinnerIcon className="h-4 w-4 text-white" /> : 'Send'}
              </button>
            </div>
          </div>
        </>
      )}
    </section>
  );
};

export default LLMChat;
