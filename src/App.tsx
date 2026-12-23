import React, { useState, useEffect, useMemo } from 'react';
import { ApiKeys, LLMProvider, LLMService } from './types';
import Header from './components/Header';
import Footer from './components/Footer';
import ApiKeyManager from './components/ApiKeyManager';
import ServerConnection from './components/ServerConnection';
import LLMChat from './components/LLMChat';
import { LoadingSpinnerIcon } from './constants';
import { convertMcpToLangchainTools } from "@h1deya/langchain-mcp-tools";


import { ChatOpenAI } from "@langchain/openai";
import { ChatAnthropic } from "@langchain/anthropic";
import { ChatGoogleGenerativeAI } from "@langchain/google-genai";


import { geminiService } from './services/geminiService';
import { openAIService } from './services/openaiService';
import { claudeService } from './services/claudeService';


import { useMcpServers } from './hooks/useMcpServers';
import { useAuth } from './hooks/useAuth';
import { createReactAgent } from "@langchain/langgraph/prebuilt";

const LOCAL_STORAGE_API_KEYS = 'mcpLlmClientApiKeys';

const App: React.FC = () => {
  const { user, loadingAuth, signOut } = useAuth();

  const [apiKeys, setApiKeys] = useState<ApiKeys>({ openai: '', claude: '', gemini: '' });
  const [activeLLMProvider, setActiveLLMProvider] = useState<LLMProvider>('gemini');
  const [activeLLMService, setActiveLLMService] = useState<LLMService | null>(geminiService);

  
  const [keysLoadedFromStorage, setKeysLoadedFromStorage] = useState<boolean>(false);

  
  const { 
    mcpServers,
    serversLoadedFromStorage,
    handleAddServer,
    handleUpdateServer,
    handleRemoveServer,
    handleConnectToServer,
    mcpCleanup,
    
    stableConnectedServerConfig, 
  } = useMcpServers({});

  
  const [langchainAgent, setLangchainAgent] = useState<ReturnType<typeof createReactAgent> | null>(null);
  
  const [agentCleanup, setAgentCleanup] = useState<any>(undefined);

  
  const agentConfigKey = useMemo(() => JSON.stringify({
    provider: activeLLMProvider,
    apiKeys,
    connectedServers: stableConnectedServerConfig,
  }), [activeLLMProvider, apiKeys, stableConnectedServerConfig]);

  
  useEffect(() => {
    
    if (!serversLoadedFromStorage || !keysLoadedFromStorage || !activeLLMService) {
       setLangchainAgent(null);
       
       setAgentCleanup(undefined);
       return;
    }

    
    const currentAgentConfig = JSON.parse(agentConfigKey);
    if (Object.keys(currentAgentConfig.connectedServers).length === 0) {
      setLangchainAgent(null);
      
      setAgentCleanup(undefined);
      return;
    }

    let cancelled = false;
    const initializeAgent = async () => {
      try {
        
        let llmInstance = null;
        switch (currentAgentConfig.provider) {
          case 'openai':
            if (currentAgentConfig.apiKeys.openai) llmInstance = new ChatOpenAI({ apiKey: currentAgentConfig.apiKeys.openai });
            break;
          case 'claude':
            if (currentAgentConfig.apiKeys.claude) llmInstance = new ChatAnthropic({ apiKey: currentAgentConfig.apiKeys.claude });
            break;
          case 'gemini':
            if (currentAgentConfig.apiKeys.gemini) llmInstance = new ChatGoogleGenerativeAI({ apiKey: currentAgentConfig.apiKeys.gemini, model: "gemini-3.5-flash-lite" });
            break;
        }
        if (!llmInstance) {
          setLangchainAgent(null);
          setAgentCleanup(undefined);
          return;
        }
        
        const toolsAndCleanup = await convertMcpToLangchainTools(
          currentAgentConfig.connectedServers, 
          { logLevel: 'info' }
        );
        if (cancelled) {
           
           if (toolsAndCleanup.cleanup) {
             toolsAndCleanup.cleanup();
           }
           setAgentCleanup(undefined);
           return;
        }
        const tools = toolsAndCleanup.tools;
        
        if (Array.isArray(tools)) {
          console.log('Langchain tools disponibles:', tools.map(t => t.name || t));
        } else {
          console.log('Langchain tools disponibles:', tools);
        }
        
        
        setAgentCleanup(() => toolsAndCleanup.cleanup);
        setLangchainAgent(() => createReactAgent({ llm: llmInstance, tools }));
      } catch (error) {
        console.error('Error during agent initialization:', error);
        setLangchainAgent(null);
        setAgentCleanup(undefined);
      }
    };
    initializeAgent();

    return () => {
      cancelled = true;
      
      if (agentCleanup) {
        agentCleanup();
      }
      setLangchainAgent(null);
      setAgentCleanup(undefined);
    };
  
  }, [agentConfigKey, serversLoadedFromStorage, keysLoadedFromStorage, activeLLMService]); 

  
  useEffect(() => {
    return () => {
      if (agentCleanup) agentCleanup();
      if (mcpCleanup) mcpCleanup();
    };
  }, [agentCleanup, mcpCleanup]); 

  
  useEffect(() => {
    try {
      const storedKeys = localStorage.getItem(LOCAL_STORAGE_API_KEYS);
      if (storedKeys) {
        const loadedKeys = JSON.parse(storedKeys) as ApiKeys;
        setApiKeys(loadedKeys); 

        if (loadedKeys && typeof loadedKeys === 'object') {
          let initialProvider: LLMProvider = 'gemini';
          if (loadedKeys.openai) initialProvider = 'openai';
          if (loadedKeys.claude) initialProvider = 'claude';
          if (loadedKeys.gemini) initialProvider = 'gemini';

          setActiveLLMProvider(initialProvider);

          switch (initialProvider) {
            case 'openai': setActiveLLMService(openAIService); break;
            case 'claude': setActiveLLMService(claudeService); break;
            case 'gemini': setActiveLLMService(geminiService); break;
            default: setActiveLLMService(geminiService); 
          }
        }
      }
    } catch (error) {
      console.error("Error loading API keys from localStorage:", error);
    } finally {
      setKeysLoadedFromStorage(true); 
    }
  }, []); 

  
  useEffect(() => {
    if (keysLoadedFromStorage) { 
      try {
        const keysToSave = JSON.stringify(apiKeys);
        localStorage.setItem(LOCAL_STORAGE_API_KEYS, keysToSave);
      } catch (error) {
        console.error("Error saving API keys to localStorage:", error);
      }
    }
  }, [apiKeys, keysLoadedFromStorage]);

  const handleApiKeysChange = (newKeys: ApiKeys) => {
    setApiKeys(newKeys); 

    if (!newKeys[activeLLMProvider]?.trim()) {
      if (newKeys.gemini?.trim()) setActiveLLMProvider('gemini');
      else if (newKeys.openai?.trim()) setActiveLLMProvider('openai');
      else if (newKeys.claude?.trim()) setActiveLLMProvider('claude');
    }
  };

  const handleLLMProviderChange = (provider: LLMProvider) => {
    setActiveLLMProvider(provider);
    switch (provider) {
      case 'openai': setActiveLLMService(openAIService); break;
      case 'claude': setActiveLLMService(claudeService); break;
      case 'gemini': setActiveLLMService(geminiService); break;
      default: setActiveLLMService(null);
    }
  };

  useEffect(() => {
    document.body.classList.add('lau-theme');
    return () => document.body.classList.remove('lau-theme');
  }, []);

  if (loadingAuth) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen bg-[#f8fafc] text-slate-700">
        <LoadingSpinnerIcon className="w-12 h-12 text-[#173A82]" />
        <p className="ml-4 text-lg font-semibold mt-4">Loading LATAM IA MCP Client...</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col min-h-screen text-slate-900">
      <Header user={user} signOut={signOut} />
      <main className="flex-grow container mx-auto p-4 md:p-6 lg:p-8 max-w-7xl">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">

          <div className="lg:col-span-4 space-y-5">
            <ApiKeyManager
              apiKeys={apiKeys}
              onApiKeysChange={handleApiKeysChange}
              activeLLMProvider={activeLLMProvider}
              onLLMProviderChange={handleLLMProviderChange}
              keysLoadedFromStorage={keysLoadedFromStorage} 
            />
            <ServerConnection
              servers={mcpServers}
              onAddServer={handleAddServer}
              onUpdateServer={handleUpdateServer}
              onRemoveServer={handleRemoveServer}
              onConnectToServer={handleConnectToServer}
              serversLoadedFromStorage={serversLoadedFromStorage}
            />
          </div>

          <div className="lg:col-span-8 space-y-5">
            {keysLoadedFromStorage && serversLoadedFromStorage && (
              <LLMChat
                apiKeys={apiKeys}
                activeProvider={activeLLMProvider}
                mcpServers={mcpServers}
                keysLoadedFromStorage={keysLoadedFromStorage}
                langchainAgent={langchainAgent} 
                activeLLMService={activeLLMService}
              />
            )}
          </div>

        </div>
      </main>
      <Footer />
    </div>
  );
};

export default App;
