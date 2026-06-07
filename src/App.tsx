import React, { useLayoutEffect, useEffect, useRef, useCallback, useState, ErrorInfo, ReactNode } from 'react';
import Sidebar from './components/Sidebar';
import ChatArea from './components/ChatArea';
import { useConversations } from './hooks/useConversations';
import { useChat } from './hooks/useChat';
import type { ApiConfig } from './types';
import './App.css';

const API_CONFIG: ApiConfig = {
  apiUrl: 'http://localhost:8080',
  apiKey: '2be068073af645ab97687437aab9951a.i6VhfEp51k14iQ5D',
};

const DEFAULT_MODEL = 'glm-4-flash';

// Global error boundary to prevent full app crashes
class AppErrorBoundary extends React.Component<{ children: ReactNode }, { hasError: boolean; error: Error | null }> {
  constructor(props: { children: ReactNode }) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('App crashed:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          height: '100vh',
          background: '#0D0D1A',
          color: '#ff4444',
          fontFamily: 'monospace',
          padding: 40,
          flexDirection: 'column',
          gap: 24,
        }}>
          <h2>应用发生错误</h2>
          <pre style={{
            background: '#1a1a2e',
            padding: 16,
            borderRadius: 8,
            overflow: 'auto',
            maxHeight: '40vh',
            width: '80%',
            color: '#ff8888',
            fontSize: 12,
          }}>
            {this.state.error?.toString()}
          </pre>
          <button onClick={() => window.location.reload()} style={{
            padding: '10px 24px',
            background: 'transparent',
            border: '1px solid #ff4444',
            color: '#ff4444',
            cursor: 'pointer',
            fontFamily: 'monospace',
          }}>
            刷新页面
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

function App() {
  const [backendOnline, setBackendOnline] = useState<boolean | null>(null);
  const [showChat, setShowChat] = useState(false);

  const checkBackend = useCallback(async () => {
    try {
      const ea = (window as any).electronAPI;
      if (ea?.chat?.getStatus) {
        // Electron mode - use IPC
        const { running } = await ea.chat.getStatus();
        setBackendOnline(running);
        setShowChat(running);
      } else {
        // Browser mode (Vite dev server without Electron)
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 3000);
        try {
          await fetch('http://localhost:8080/health', { signal: controller.signal });
          setBackendOnline(true);
          setShowChat(true);
        } finally {
          clearTimeout(timeout);
        }
      }
    } catch (e: any) {
      console.warn('Backend check failed:', e?.message || e);
      setBackendOnline(false);
    }
  }, []);

  // Check backend health on mount
  useEffect(() => {
    checkBackend();
  }, [checkBackend]);

  // Retry if offline
  useEffect(() => {
    if (backendOnline === false) {
      const timer = setTimeout(checkBackend, 5000);
      return () => clearTimeout(timer);
    }
  }, [backendOnline, checkBackend]);

  // Listen for server-stopped event
  useEffect(() => {
    const ea = (window as any).electronAPI;
    if (ea?.launcher?.onServerStopped) {
      const unsub = ea.launcher.onServerStopped(() => {
        setBackendOnline(false);
        setShowChat(false);
      });
      return unsub;
    }
  }, []);

  return (
    <div className="app-container">
      <div className="grid-overlay" />
      <div className="scanline" />

      {showChat ? (
        <ChatApp />
      ) : (
        <OfflineScreen retry={checkBackend} />
      )}
    </div>
  );
}

function ChatApp() {
  const {
    conversations,
    activeId,
    setActiveId,
    createConversation,
    deleteConversation,
    updateConversation,
  } = useConversations();

  const conversationsRef = useRef(conversations);
  conversationsRef.current = conversations;

  const {
    messages,
    isLoading,
    sendMessage,
    clearMessages,
    setMessages,
  } = useChat(API_CONFIG);

  const justSwitchedRef = useRef(false);
  const activeIdRef = useRef(activeId);
  activeIdRef.current = activeId;
  const isSendingRef = useRef(false);

  const loadConversation = useCallback((convId: string | null) => {
    justSwitchedRef.current = true;
    const conv = conversationsRef.current.find((c) => c.id === convId);
    if (conv) {
      setMessages(conv.messages || []);
    } else {
      setMessages([]);
    }
  }, []);

  // Track last loaded activeId to avoid re-loading same conversation
  const lastLoadedIdRef = useRef<string | null>(null);

  useLayoutEffect(() => {
    // Skip during active send
    if (isSendingRef.current) return;
    // Skip if already loaded this conversation
    if (activeId === lastLoadedIdRef.current) return;
    lastLoadedIdRef.current = activeId;
    loadConversation(activeId);
  }, [activeId]);

  const handleSendMessage = async (content: string) => {
    isSendingRef.current = true;
    const currentActiveId = activeIdRef.current;
    const latestConvs = conversationsRef.current;

    if (!currentActiveId) {
      createConversation();
      setMessages([]);
      try {
        await sendMessage(content, DEFAULT_MODEL, []);
      } finally {
        isSendingRef.current = false;
      }
    } else {
      const activeConv = latestConvs.find((c) => c.id === currentActiveId);
      const history = activeConv?.messages || [];
      try {
        await sendMessage(content, DEFAULT_MODEL, history);
      } finally {
        isSendingRef.current = false;
      }
    }
  };

  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (justSwitchedRef.current) {
      justSwitchedRef.current = false;
      return;
    }
    const currentActiveId = activeIdRef.current;
    if (!currentActiveId || messages.length === 0) return;

    if (saveTimerRef.current) {
      clearTimeout(saveTimerRef.current);
    }

    const save = () => {
      const conv = conversationsRef.current.find((c) => c.id === currentActiveId);
      if (!conv) return;
      const currentJson = JSON.stringify(conv.messages || []);
      const newJson = JSON.stringify(messages);
      if (currentJson !== newJson) {
        updateConversation(currentActiveId, {
          messages,
          ...(conv.title === '新对话' && (!conv.messages || conv.messages.length === 0)
            ? { title: messages[0]?.content?.slice(0, 28) + (messages[0]?.content?.length > 28 ? '...' : '') }
            : {}),
        });
      }
    };

    if (isLoading) {
      saveTimerRef.current = setTimeout(save, 500);
    } else {
      save();
    }

    return () => {
      if (saveTimerRef.current) {
        clearTimeout(saveTimerRef.current);
        saveTimerRef.current = null;
      }
    };
  }, [messages, isLoading]);

  return (
    <>
      <Sidebar
        conversations={conversations}
        activeId={activeId}
        isLoading={isLoading}
        onNewChat={() => {
          const newConv = createConversation();
          setActiveId(newConv.id);
        }}
        onSelectChat={setActiveId}
        onDeleteChat={deleteConversation}
      />
      <ChatArea
        messages={messages}
        isLoading={isLoading}
        onSendMessage={handleSendMessage}
        onClearMessages={clearMessages}
        conversationCount={conversations.length}
      />
    </>
  );
}

function OfflineScreen({ retry }: { retry: () => void }) {
  return (
    <div style={{
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      height: '100vh',
      width: '100vw',
      background: '#0D0D1A',
      color: '#c44040',
      fontFamily: 'monospace',
    }}>
      <div style={{ textAlign: 'center' }}>
        <div style={{ fontSize: 48, marginBottom: 16 }}>★</div>
        <h2 style={{ color: '#c44040', marginBottom: 8 }}>后端服务未连接</h2>
        <p style={{ color: '#888', marginBottom: 24 }}>请确保 Go 服务器已启动 (端口 8080)</p>
        <button
          onClick={retry}
          style={{
            padding: '10px 24px',
            background: 'transparent',
            border: '1px solid #c44040',
            color: '#c44040',
            cursor: 'pointer',
            fontFamily: 'monospace',
            fontSize: 14,
          }}
        >
          重新连接
        </button>
      </div>
    </div>
  );
}

export default function AppWithErrorBoundary() {
  return (
    <AppErrorBoundary>
      <App />
    </AppErrorBoundary>
  );
}
