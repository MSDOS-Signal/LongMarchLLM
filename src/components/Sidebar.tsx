import type { Conversation } from '../types';
import { getRandomShortQuote } from '../data/quotes';
import { useEffect, useState } from 'react';
import './Sidebar.css';

interface SidebarProps {
  conversations: Conversation[];
  activeId: string | null;
  isLoading: boolean;
  onNewChat: () => void;
  onSelectChat: (id: string) => void;
  onDeleteChat: (id: string) => void;
}

function Sidebar({
  conversations,
  activeId,
  isLoading,
  onNewChat,
  onSelectChat,
  onDeleteChat,
}: SidebarProps) {
  const [quote, setQuote] = useState(() => getRandomShortQuote());

  useEffect(() => {
    setQuote(getRandomShortQuote());
  }, []);

  return (
    <div className="sidebar">
      {/* 顶部：毛主席头像 + 标题 */}
      <div className="sidebar-header">
        <div className="header-brand">
          <img
            className="mao-avatar"
            src="./mao.png"
            alt="Mao"
          />
          <div className="brand-text">
            <h1 className="brand-title">LONGMARCH LLM</h1>
            <span className="brand-version">v2.0 // TACTICAL AI</span>
          </div>
        </div>
        <div className="header-status">
          <span className="status-dot online"></span>
          <span className="status-text">ONLINE</span>
        </div>
      </div>

      <div className="sidebar-divider" />

      {/* 视频播放器 - 带红色标签 */}
      <div className="sidebar-video">
        <video
          className="sidebar-video-element"
          src="./LongMarch.mp4"
          autoPlay
          muted
          loop
          playsInline
        />
        <div className="sidebar-video-label">
          <span className="video-tag">长征</span>
          <span className="video-sub">LONGMARCH AI</span>
        </div>
      </div>

      {/* 毛主席语录 */}
      <div className="sidebar-quote">
        <span className="quote-diamond">◆</span><p className="quote-text">{quote}</p><span className="quote-diamond">◆</span>
      </div>

      {/* 操作按钮 */}
      <div className="sidebar-actions">
        <button className="action-btn primary" onClick={onNewChat}>
          <span className="btn-icon">+</span>
          <span>NEW SESSION</span>
        </button>
      </div>

      {/* 会话列表 */}
      <div className="section-block flex-1">
        <div className="section-label">
          SESSIONS ({conversations.length})
        </div>
        <div className="session-list">
          {conversations.length === 0 ? (
            <div className="empty-state">
              <span className="empty-icon">—</span>
              <p>NO ACTIVE SESSIONS</p>
            </div>
          ) : (
            conversations.map((conv) => (
              <div
                key={conv.id}
                className={`session-item ${conv.id === activeId ? 'active' : ''}`}
                onClick={() => onSelectChat(conv.id)}
              >
                <span className="session-indicator">
                  {conv.id === activeId ? '▸' : '·'}
                </span>
                <span className="session-title">{conv.title}</span>
                <button
                  className="session-delete"
                  onClick={(e) => {
                    e.stopPropagation();
                    onDeleteChat(conv.id);
                  }}
                  title="Delete session"
                >
                  ×
                </button>
              </div>
            ))
          )}
        </div>
      </div>

      {/* 底部信息 */}
      <div className="sidebar-footer">
        <div className="footer-divider" />
        <div className="footer-info">
          <span className="footer-label">SYS</span>
          <span className="footer-value">GEMMA-4 // LM STUDIO</span>
        </div>
        <div className="footer-info">
          <span className="footer-label">CONN</span>
          <span className="footer-value">26.0.3.6:1234</span>
        </div>
        <div className={`footer-red-line ${isLoading ? 'ai-active' : ''}`} />
      </div>
    </div>
  );
}

export default Sidebar;
