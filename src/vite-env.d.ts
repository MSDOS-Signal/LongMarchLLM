interface ElectronAPI {
  getApiConfig: () => Promise<{
    apiUrl: string;
    apiKey: string;
  }>;
  launcher: {
    getStatus: () => Promise<{ running: boolean; startTime: string | null }>;
    start: () => Promise<{ success: boolean; message?: string }>;
    stop: () => Promise<{ success: boolean; message?: string }>;
    getLogs: () => Promise<string[]>;
    getStats: () => Promise<any>;
    openChat: () => Promise<{ success: boolean }>;
    onServerLogs: (callback: (data: string[]) => void) => void;
    onServerStopped: (callback: () => void) => void;
  };
  chat: {
    getStatus: () => Promise<{ running: boolean }>;
  };
}

interface ImportMetaEnv {
  readonly BASE_URL: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}

declare global {
  interface Window {
    electronAPI?: ElectronAPI;
  }
}

declare module '*.png' {
  const value: string;
  export default value;
}

declare module '*.mp4' {
  const value: string;
  export default value;
}

export {};
