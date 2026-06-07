import React, { useState, useRef, useEffect, useCallback } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { getRandomLongQuote } from '../data/quotes';
import type { ChatMessage } from '../types';
import './ChatArea.css';

interface ChatAreaProps {
  messages: ChatMessage[];
  isLoading: boolean;
  onSendMessage: (content: string) => void;
  onClearMessages: () => void;
  conversationCount?: number;
}

// Robust markdown fixer for AI-generated text
function fixMarkdownContent(text: string): string {
  if (!text) return text;

  try {
    // --- Pre-process: strip invisible characters ---
    text = text.replace(/[\u200B-\u200D\uFEFF\u00A0]/g, ' ');
    text = text.replace(/[\u0000-\u0008\u000B-\u001F\u007F]/g, '');
    text = text.replace(/\r\n/g, '\n');

    // --- Pre-process: checkbox ---
    text = text.replace(/\[✅\]/g, '[x]');
    text = text.replace(/\[.*?[xX✓✔].*?\]/g, '[x]');

    // --- Fix #1: "* * text * *" → "**text**" (AI's fake-bold with spaced asterisks) ---
    text = text.replace(/^\*\s+\*\s+(.+?)\s+\*\s+\*$/gm, '**$1**');
    text = text.replace(/\*\s+\*\s+(.+?)\s+\*\s+\*/g, '**$1**');

    // --- Fix #2: "***text***" → "**text**" (3-star bold) ---
    text = text.replace(/\*{3}([^*\n]+?)\*{3}/g, '**$1**');

    // --- Fix #3: "****" → "** **" (two adjoined bold blocks) ---
    text = text.replace(/\*{4,}/g, '** **');

    // --- Fix #4: Headers without space after # ---
    text = text.replace(/^(#{1,6})([^#\s])/gm, '$1 $2');

    // --- Fix #5: "** text**" or "**text **" → "**text**" ---
    text = text.replace(/\*\*\s+([^*\s][^*]*?)\*\*/g, '**$1**');
    text = text.replace(/\*\*([^*\s][^*]*?)\s+\*\*/g, '**$1**');

    // --- Fix #6: "**:**" (empty bold + colon) → just colon ---
    text = text.replace(/\*\*\s*:\s*\*\*/g, ':');

    // --- Fix #7: Remove stray "** **" (empty bold pairs) ---
    text = text.replace(/\*\*\s+\*\*/g, ' ');

    // Now process line by line for context-sensitive fixes
    const lines = text.split('\n');
    const fixed: string[] = [];
    let inCodeBlock = false;

    for (let i = 0; i < lines.length; i++) {
      let line = lines[i];

      // --- Skip code blocks ---
      if (line.trim().startsWith('```')) {
        inCodeBlock = !inCodeBlock;
        fixed.push(line);
        continue;
      }
      if (inCodeBlock) {
        fixed.push(line);
        continue;
      }

      // --- Check if this is a table row ---
      const trimmed = line.trim();
      const isTableLine = trimmed.startsWith('|') && trimmed.endsWith('|');
      const isTableDivider = trimmed.match(/^\|?\s*:?-+:?\s*(\|\s*:?-+:?\s*)+\|?\s*$/);

      if (isTableLine || isTableDivider) {
        if (!isTableDivider) {
          line = line.replace(/\|([^|]+)/g, (match, cell) => {
            const count = (cell.match(/\*\*/g) || []).length;
            if (count % 2 !== 0) {
              return '|' + cell.replace(/\s*$/, '**');
            }
            return match;
          });
        }
        fixed.push(line);
        continue;
      }

      // --- Line-level fixes ---
      const starCount = (line.match(/\*\*/g) || []).length;
      if (starCount % 2 !== 0) {
        const lastIdx = line.lastIndexOf('**');
        if (lastIdx === line.length - 2) {
          line = line.slice(0, -2);
        } else {
          line = line + '**';
        }
      }

      line = line.replace(/^(\d+)\.(\s*[A-Za-z\u4E00-\u9FFF\[\*])/, '$1. $2');
      line = line.replace(/^(-|\*)\s*(\S)/, '$1 $2');
      line = line.replace(/([a-zA-Z\u4E00-\u9FFF])\.([A-Z\u4E00-\u9FFF])/g, '$1. $2');

      fixed.push(line);
    }

    let result = fixed.join('\n');
    result = result.replace(/\*\*\n\*\*/g, ' ');
    result = result.replace(/\n{3,}/g, '\n\n');

    return result.trim();
  } catch (e) {
    // If any fix fails, return original text to prevent crash
    console.warn('fixMarkdownContent error:', e);
    return text;
  }
}

// Code block component with copy button and language label
function CodeBlock({ language, code }: { language: string; code: string }) {
  const [copied, setCopied] = useState(false);
  const displayLang = language || 'text';

  const handleCopy = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback for older browsers
      const textarea = document.createElement('textarea');
      textarea.value = code;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  }, [code]);

  return (
    <div className="code-block-wrapper">
      <div className="code-block-header">
        <span className="code-lang">{displayLang}</span>
        <button
          className="code-copy-btn"
          onClick={handleCopy}
          title="复制代码"
        >
          {copied ? '✓ 已复制' : '复制'}
        </button>
      </div>
      <pre className="code-block-pre">
        <code className="code-block-code">{code}</code>
      </pre>
    </div>
  );
}

function ChatArea({ messages, isLoading, onSendMessage, onClearMessages, conversationCount }: ChatAreaProps) {
  const [input, setInput] = useState('');
  const [longQuote] = useState(() => getRandomLongQuote());
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (input.trim() && !isLoading) {
      onSendMessage(input.trim());
      setInput('');
      if (textareaRef.current) {
        textareaRef.current.style.height = 'auto';
      }
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit(e);
    }
  };

  const handleTextareaInput = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setInput(e.target.value);
    const textarea = e.target;
    textarea.style.height = 'auto';
    textarea.style.height = Math.min(textarea.scrollHeight, 150) + 'px';
  };

  // Custom code renderer for ReactMarkdown
  const codeRenderers = {
    code({ className, children, ...props }: any) {
      const match = /language-(\w+)/.exec(className || '');
      const isBlock = className?.includes('language-');

      if (isBlock) {
        try {
          const code = children != null ? String(children).replace(/\n$/, '') : '';
          const language = match ? match[1] : '';
          return <CodeBlock language={language} code={code} />;
        } catch {
          return <code className={className} {...props}>{children}</code>;
        }
      }

      return (
        <code className={className} {...props}>
          {children}
        </code>
      );
    },
  };

  return (
    <div className="chat-area">
      <div className="chat-header">
        <div className="header-left">
          <div className="header-red-star">
            <svg viewBox="0 0 100 100" width="12" height="12">
              <polygon
                points="50,5 63,35 95,38 72,60 78,93 50,75 22,93 28,60 5,38 37,35"
                fill="#c44040"
              />
            </svg>
          </div>
          <span className="header-tag">SESSION</span>
          <span className="header-title">
            {messages.length > 0 ? `ACTIVE // ${conversationCount ?? messages.length} MSGS` : 'STANDBY'}
          </span>
        </div>
        <div className="header-right">
          <div className="header-status">
            <span className={`status-dot ${isLoading ? 'processing' : 'ready'}`} />
            <span className="status-label">
              {isLoading ? 'PROCESSING' : 'READY'}
            </span>
          </div>
          <button
            className="header-btn"
            onClick={onClearMessages}
            disabled={messages.length === 0}
            title="Clear session"
          >
            CLR
          </button>
        </div>
      </div>

      <div className="chat-divider" />

      <div className="messages-container">
        {messages.length === 0 ? (
          <div className="welcome-screen">
            <div className="welcome-star-container">
              <svg viewBox="0 0 100 100" width="48" height="48" className="welcome-star-svg">
                <polygon
                  points="50,5 63,35 95,38 72,60 78,93 50,75 22,93 28,60 5,38 37,35"
                  fill="#c44040"
                />
              </svg>
            </div>

            <div className="welcome-long-quote">
              <p className="welcome-long-quote-text">"{longQuote}"</p>
            </div>

            <div className="welcome-ascii">
              <pre className="ascii-art">
                {'┌──────────────────────────────────┐'}{'\n'}
                {'│   LONGMARCH LLM  //  v2.0       │'}{'\n'}
                {'│   TACTICAL AI ASSISTANCE        │'}{'\n'}
                {'├──────────────────────────────────'}{'\n'}
                {'│   MODEL:  GLM-4-FLASH           │'}{'\n'}
                {'│   STATUS: OPERATIONAL           │'}{'\n'}
                {'│   LATENCY: <50ms                │'}{'\n'}
                {'└──────────────────────────────────┘'}
              </pre>
            </div>

            <div className="welcome-prompt">
              <span className="prompt-prefix">&gt; </span>
              <span className="prompt-text">AWAITING INPUT_</span>
            </div>
            <div className="welcome-hints">
              <div className="hint-line">
                <span className="hint-key">[ENTER]</span>
                <span className="hint-desc">SEND</span>
              </div>
              <div className="hint-line">
                <span className="hint-key">[SHIFT+ENTER]</span>
                <span className="hint-desc">NEW LINE</span>
              </div>
            </div>
          </div>
        ) : (
          messages.map((msg) => (
            <div key={msg.id} className={`message ${msg.role}`}>
              {msg.role === 'user' ? (
                <div className="message-user">
                  <div className="msg-header">
                    <span className="msg-prefix">&gt; </span>
                    <span className="msg-role">USR</span>
                    <span className="msg-time">
                      {new Date(msg.timestamp).toLocaleTimeString('zh-CN', {
                        hour: '2-digit',
                        minute: '2-digit',
                        second: '2-digit',
                        hour12: false,
                      })}
                    </span>
                  </div>
                  <div className="msg-body">{msg.content}</div>
                </div>
              ) : (
                <div className="message-assistant">
                  <div className="msg-header">
                    <span className="msg-prefix">&gt; </span>
                    <span className="msg-role">AI</span>
                    <span className="msg-time">
                      {new Date(msg.timestamp).toLocaleTimeString('zh-CN', {
                        hour: '2-digit',
                        minute: '2-digit',
                        second: '2-digit',
                        hour12: false,
                      })}
                    </span>
                  </div>
                  <div className="msg-body">
                    {msg.content ? (
                      <ReactMarkdown remarkPlugins={[remarkGfm]} components={codeRenderers}>
                        {fixMarkdownContent(msg.content)}
                      </ReactMarkdown>
                    ) : (
                      <span className="typing-cursor">█</span>
                    )}
                  </div>
                </div>
              )}
            </div>
          ))
        )}
        <div ref={messagesEndRef} />
      </div>

      <form className="input-area" onSubmit={handleSubmit}>
        <div className="input-divider" />
        <div className="input-row">
          <span className="input-prefix">&gt; </span>
          <textarea
            ref={textareaRef}
            value={input}
            onChange={handleTextareaInput}
            onKeyDown={handleKeyDown}
            placeholder="ENTER COMMAND OR QUERY..."
            rows={1}
            disabled={isLoading}
          />
          <button
            type="submit"
            className="send-btn"
            disabled={!input.trim() || isLoading}
          >
            {isLoading ? '···' : 'SEND'}
          </button>
        </div>
        <div className="input-footer">
          <span className="footer-disclaimer">
            AI OUTPUT MAY CONTAIN INACCURACIES — VERIFY CRITICAL INFORMATION
          </span>
        </div>
      </form>
    </div>
  );
}

export default ChatArea;
