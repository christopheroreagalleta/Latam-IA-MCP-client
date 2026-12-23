import React, { useState } from 'react';
import { ApiKeys, LLMProvider } from '../types';
import { KeyIcon, OpenAiIcon, ClaudeIcon, GeminiIcon, CheckCircleIcon } from '../constants';

interface ApiKeyManagerProps {
  apiKeys: ApiKeys;
  onApiKeysChange: (keys: ApiKeys) => void;
  activeLLMProvider: LLMProvider;
  onLLMProviderChange: (provider: LLMProvider) => void;
  keysLoadedFromStorage: boolean;
}

const PROVIDER_META: {
  id: LLMProvider;
  label: string;
  placeholder: string;
  Icon: React.FC<{ className?: string }>;
}[] = [
  { id: 'gemini', label: 'Gemini', placeholder: 'AIza...', Icon: GeminiIcon },
  { id: 'openai', label: 'OpenAI', placeholder: 'sk-...', Icon: OpenAiIcon },
  { id: 'claude', label: 'Claude', placeholder: 'sk-ant-...', Icon: ClaudeIcon },
];

const ApiKeyManager: React.FC<ApiKeyManagerProps> = ({
  apiKeys,
  onApiKeysChange,
  activeLLMProvider,
  onLLMProviderChange,
}) => {
  const [showKey, setShowKey] = useState(false);

  const activeMeta = PROVIDER_META.find((p) => p.id === activeLLMProvider) || PROVIDER_META[0];
  const currentValue = apiKeys[activeLLMProvider] || '';
  const hasKey = Boolean(currentValue.trim());

  const handleKeyChange = (val: string) => {
    onApiKeysChange({
      ...apiKeys,
      [activeLLMProvider]: val,
    });
  };

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="mb-4 flex items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
          <KeyIcon className="h-4 w-4 text-[#173A82]" />
          <span>Bring Your Own Token</span>
        </h2>
        {hasKey && (
          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 border border-emerald-200">
            <CheckCircleIcon className="h-3.5 w-3.5 text-emerald-600" />
            Ready
          </span>
        )}
      </div>

      <div className="mb-4 grid grid-cols-3 gap-1.5 rounded-xl bg-slate-100 p-1">
        {PROVIDER_META.map(({ id, label, Icon }) => {
          const isActive = activeLLMProvider === id;
          const isConfigured = Boolean(apiKeys[id]?.trim());
          return (
            <button
              key={id}
              type="button"
              onClick={() => onLLMProviderChange(id)}
              className={`flex items-center justify-center gap-1.5 rounded-lg px-2.5 py-2 text-xs font-semibold transition-all cursor-pointer ${
                isActive
                  ? 'bg-[#173A82] text-white shadow-sm'
                  : 'text-slate-600 hover:bg-white/80 hover:text-slate-900'
              }`}
            >
              <Icon className="h-3.5 w-3.5 shrink-0" />
              <span>{label}</span>
              {isConfigured && !isActive && (
                <span className="h-1.5 w-1.5 rounded-full bg-[#39AC60]" title="API Key saved" />
              )}
            </button>
          );
        })}
      </div>

      <div>
        <label htmlFor="active-api-key" className="mb-1.5 block text-xs font-semibold text-slate-600">
          {activeMeta.label} API Key
        </label>
        <div className="relative">
          <input
            id="active-api-key"
            type={showKey ? 'text' : 'password'}
            value={currentValue}
            onChange={(e) => handleKeyChange(e.target.value)}
            placeholder={activeMeta.placeholder}
            autoComplete={showKey ? 'off' : 'current-password'}
            className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 pr-16 text-sm text-slate-900 focus:border-[#173A82] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#173A82]/15"
          />
          <button
            type="button"
            onClick={() => setShowKey((prev) => !prev)}
            className="absolute inset-y-0 right-0 px-3 text-xs font-semibold text-slate-500 hover:text-[#173A82] cursor-pointer"
          >
            {showKey ? 'Hide' : 'Show'}
          </button>
        </div>
        <p className="mt-2 text-[11px] text-slate-500">
          Stored locally in your browser only. Never sent to any intermediate server.
        </p>
      </div>
    </section>
  );
};

export default ApiKeyManager;
