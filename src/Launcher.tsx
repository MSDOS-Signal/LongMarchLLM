import { useState, useEffect, useRef, useCallback } from 'react';
import './Launcher.css';

interface LogEntry {
  timestamp: string;
  level: string;
  message: string;
}

interface ServerStatus {
  running: boolean;
  startTime: string | null;
}

function parseLog(line: string): LogEntry {
  const match = line.match(/\[(\d{2}:\d{2}:\d{2})\] \[(\w+)\] (.*)/);
  if (match) {
    return { timestamp: match[1], level: match[2], message: match[3] };
  }
  return { timestamp: '', level: 'INFO', message: line };
}

function Launcher() {
  const [serverStatus, setServerStatus] = useState<ServerStatus>({ running: false, startTime: null });
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [isStarting, setIsStarting] = useState(false);
  const [isStopping, setIsStopping] = useState(false);
  const [, setOfflineFailCount] = useState(0);
  const gracePeriodRef = useRef(false);
  const logEndRef = useRef<HTMLDivElement>(null);
  const particleCanvasRef = useRef<HTMLCanvasElement>(null);

  const useElectron = typeof window !== 'undefined' && window.electronAPI;

  // Particle effect
  const initParticles = useCallback(() => {
    const canvas = particleCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    resize();
    window.addEventListener('resize', resize);

    interface Particle {
      x: number;
      y: number;
      vx: number;
      vy: number;
      size: number;
      opacity: number;
      color: string;
    }

    const particles: Particle[] = [];
    const colors = ['#cc2200', '#ffd700', '#cc9966', '#ff4444'];

    for (let i = 0; i < 80; i++) {
      particles.push({
        x: Math.random() * canvas.width,
        y: Math.random() * canvas.height,
        vx: (Math.random() - 0.5) * 0.3,
        vy: (Math.random() - 0.5) * 0.3,
        size: Math.random() * 2 + 0.5,
        opacity: Math.random() * 0.5 + 0.1,
        color: colors[Math.floor(Math.random() * colors.length)],
      });
    }

    let animId: number;
    const animate = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        p.x += p.vx;
        p.y += p.vy;

        if (p.x < 0) p.x = canvas.width;
        if (p.x > canvas.width) p.x = 0;
        if (p.y < 0) p.y = canvas.height;
        if (p.y > canvas.height) p.y = 0;

        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fillStyle = p.color + Math.floor(p.opacity * 255).toString(16).padStart(2, '0');
        ctx.fill();

        for (let j = i + 1; j < particles.length; j++) {
          const p2 = particles[j];
          const dx = p.x - p2.x;
          const dy = p.y - p2.y;
          const dist = Math.sqrt(dx * dx + dy * dy);
          if (dist < 120) {
            ctx.beginPath();
            ctx.moveTo(p.x, p.y);
            ctx.lineTo(p2.x, p2.y);
            ctx.strokeStyle = `rgba(204, 34, 0, ${(1 - dist / 120) * 0.15})`;
            ctx.lineWidth = 0.5;
            ctx.stroke();
          }
        }
      }

      animId = requestAnimationFrame(animate);
    };
    animate();

    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener('resize', resize);
    };
  }, []);

  useEffect(() => {
    return initParticles();
  }, [initParticles]);

  const fetchStatus = async () => {
    try {
      let data: ServerStatus;
      if (useElectron) {
        data = await (window as any).electronAPI.launcher.getStatus();
      } else {
        const res = await fetch('http://localhost:8080/health', {
          signal: AbortSignal.timeout(5000),
        });
        data = { running: res.ok, startTime: null };
      }
      if (gracePeriodRef.current && !data.running) return;
      if (gracePeriodRef.current && data.running) gracePeriodRef.current = false;
      // 成功则重置失败计数
      setOfflineFailCount(0);
      setServerStatus(data);
    } catch {
      if (gracePeriodRef.current) return;
      // 连续 3 次失败才判定为离线
      setOfflineFailCount((prev) => {
        const next = prev + 1;
        if (next >= 3) {
          setServerStatus({ running: false, startTime: null });
          return 0;
        }
        return next;
      });
    }
  };

  const fetchLogs = async () => {
    try {
      let data: string[];
      if (useElectron) {
        data = await (window as any).electronAPI.launcher.getLogs();
      } else {
        const res = await fetch('http://localhost:8080/api/logs');
        data = await res.json();
      }
      const parsed = data.map((line: string) => parseLog(line));
      setLogs(parsed);
    } catch {
      // ignore
    }
  };

  const handleStart = async () => {
    setIsStarting(true);
    try {
      if (useElectron) {
        await (window as any).electronAPI.launcher.start();
      } else {
        await fetch('http://localhost:8080/api/start', { method: 'POST' });
      }
      // 乐观更新
      setServerStatus({ running: true, startTime: new Date().toISOString() });
      gracePeriodRef.current = true;
      setIsStarting(false);
      // 30 秒后 grace period 结束
      setTimeout(() => { gracePeriodRef.current = false; }, 30000);
    } catch {
      gracePeriodRef.current = false;
      setIsStarting(false);
      fetchStatus();
    }
  };

  const handleStop = async () => {
    setIsStopping(true);
    gracePeriodRef.current = false;
    try {
      if (useElectron) {
        await (window as any).electronAPI.launcher.stop();
      } else {
        await fetch('http://localhost:8080/api/stop', { method: 'POST' });
      }
      setServerStatus({ running: false, startTime: null });
      setIsStopping(false);
    } catch {
      setIsStopping(false);
      fetchStatus();
    }
  };

  useEffect(() => {
    fetchStatus();
    const interval = setInterval(fetchStatus, 2000);
    return () => clearInterval(interval);
  }, []);

  // If server auto-starts, optimistically update status
  useEffect(() => {
    if (useElectron) {
      const checkAutoStart = async () => {
        const status = await (window as any).electronAPI.launcher.getStatus();
        if (status.running) {
          setServerStatus(status);
          setOfflineFailCount(0);
        }
      };
      checkAutoStart();
    }
  }, []);

  useEffect(() => {
    if (serverStatus.running) {
      setOfflineFailCount(0);
      fetchLogs();
      const pollRef = window.setInterval(fetchLogs, 1000);
      return () => clearInterval(pollRef);
    } else {
      setLogs([]);
    }
  }, [serverStatus.running]);

  useEffect(() => {
    if (useElectron) {
      (window as any).electronAPI.launcher.onServerLogs((data: string[]) => {
        const parsed = data.map((line: string) => parseLog(line));
        setLogs(parsed);
      });
      (window as any).electronAPI.launcher.onServerStopped(() => {
        if (!gracePeriodRef.current) {
          setServerStatus({ running: false, startTime: null });
        }
      });
    }
  }, [useElectron]);

  useEffect(() => {
    logEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [logs]);

  return (
    <div className="launcher-root">
      {/* Particle canvas */}
      <canvas ref={particleCanvasRef} className="particle-canvas" />

      {/* Animated background decorations */}
      <div className="bg-deco deco-star-1">★</div>
      <div className="bg-deco deco-star-2">★</div>
      <div className="bg-deco deco-gear">⚙</div>
      <div className="bg-deco deco-ring"></div>

      {/* Header */}
      <header className="launcher-header">
        <div className="launcher-logo">
          <span className="logo-star logo-star-spin">★</span>
          <span className="logo-text">长征大模型</span>
        </div>
        <div className="launcher-status">
          <span className={`status-dot ${serverStatus.running ? 'online' : 'offline'}`} />
          <span className="status-text">
            {serverStatus.running ? '服务运行中' : '服务离线'}
          </span>
        </div>
      </header>

      {/* Main content */}
      <main className="launcher-main">
        {/* Controls */}
        <div className="launcher-controls">
          <button
            className={`ctrl-btn ctrl-start ${isStarting ? 'loading' : ''} ${serverStatus.running ? '' : 'pulse-glow'}`}
            onClick={handleStart}
            disabled={serverStatus.running || isStarting}
          >
            <span className="ctrl-icon">▶</span>
            <span>启动服务</span>
          </button>
          <button
            className={`ctrl-btn ctrl-stop ${isStopping ? 'loading' : ''}`}
            onClick={handleStop}
            disabled={!serverStatus.running || isStopping}
          >
            <span className="ctrl-icon">■</span>
            <span>停止服务</span>
          </button>
          <button
            className="ctrl-btn ctrl-chat"
            onClick={() => { if (useElectron && window.electronAPI) window.electronAPI.launcher.openChat(); }}
            disabled={!serverStatus.running}
          >
            <span className="ctrl-icon">💬</span>
            <span>打开对话窗口</span>
          </button>
        </div>

        {/* Info cards */}
        <div className="info-row">
          <div className="info-card card-glow">
            <div className="info-label">API 地址</div>
            <div className="info-value">http://localhost:8080</div>
            <div className="info-bar"><div className="info-bar-fill" style={{ width: '100%' }}></div></div>
          </div>
          <div className="info-card card-glow">
            <div className="info-label">模型</div>
            <div className="info-value">Long_March</div>
            <div className="info-bar"><div className="info-bar-fill" style={{ width: '100%' }}></div></div>
          </div>
          <div className="info-card card-glow">
            <div className="info-label">服务商</div>
            <div className="info-value">长征 Web</div>
            <div className="info-bar"><div className="info-bar-fill" style={{ width: '100%' }}></div></div>
          </div>
        </div>

        {/* Logs */}
        <div className="section-title">
          <span className="title-decor">◈</span> 服务日志
        </div>
        <div className="log-box">
          {logs.length === 0 ? (
            <div className="log-empty">
              {serverStatus.running ? '等待日志...' : '服务未启动'}
            </div>
          ) : (
            logs.map((log, i) => (
              <div key={i} className={`log-line log-${log.level.toLowerCase()}`}>
                <span className="log-time">{log.timestamp}</span>
                <span className="log-level">[{log.level}]</span>
                <span className="log-text">{log.message}</span>
              </div>
            ))
          )}
          <div ref={logEndRef} />
        </div>
      </main>

      {/* Footer */}
      <footer className="launcher-footer">
        <span>长征大模型 v2.0</span>
        <span className="sep">·</span>
        <span>马克思主义中国化 · 人工智能服务</span>
      </footer>
    </div>
  );
}

export default Launcher;
