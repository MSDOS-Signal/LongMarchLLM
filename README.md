# 长征AI大模型 2.0 (LongMarch LLM)

**长征AI大模型V2.0 - 桌面端智能助手**

![用户端主界面](mdImg/用户端0.png)

---

## 项目概述

**长征AI大模型 2.0** 是一款基于智谱AI GLM-4-Flash模型的桌面端AI对话应用。项目采用 Electron + Go + React 的混合架构，集成了 Go 语言编写的后端代理服务器和 React 前端对话界面，提供跨平台（Windows / Linux / macOS）的本地AI助手体验。

> 开发者：**xinhao**（董昕昊）
> GitHub: https://github.com/MSDOS-Signal

---

## 技术架构

### 整体架构

```
┌──────────────────────────────────────────────────────┐
│                  Electron Shell                      │
│  ┌──────────────┐        ┌─────────────────────┐     │
│  │   Launcher   │◄──IPC──│   Main Process      │     │
│  │  (Control UI)│        │  (BrowserWindows)   │     │
│  └──────────────┘        └─────────────────────┘     │
│                                     │                │
│  ┌──────────────┐        ┌──────────▼───────────┐    │
│  │   Chat UI    │──HTTP──│   Go Proxy Server    │    │
│  │  (React/SPA) │  :8080 │  (Gin Framework)     │    │
│  └──────────────┘        └──────────┬───────────┘    │
│                                     │                │
│  ┌──────────────────────────────────▼───────────┐    │
│  │           ZhipuAI GLM API (Cloud)            │    │
│  │   https://open.bigmodel.cn/api/paas/v4       │    │
│  └──────────────────────────────────────────────┘    │
└──────────────────────────────────────────────────────┘
```

### 前端技术栈

| 技术 | 版本 | 用途 |
|------|------|------|
| **React** | 18.2.0 | UI 组件库 |
| **TypeScript** | 5.3.0 | 类型安全 |
| **Vite** | 5.0.0 | 前端构建工具 |
| **electron-builder** | 24.9.0 | Electron 桌面打包 |
| **react-markdown** | 9.0.1 | Markdown 渲染 |
| **remark-gfm** | 4.0.0 | GitHub Flavored Markdown 支持 |
| **rehype-raw / rehype-sanitize** | 7.0.0 / 6.0.0 | HTML 解析与安全过滤 |
| **axios** | 1.6.0 | HTTP 请求 |
| **echarts** | 6.1.0 | 数据可视化（统计图表） |

### 后端技术栈

| 技术 | 版本 | 用途 |
|------|------|------|
| **Go** | 1.21 | 后端服务语言 |
| **Gin** | 1.9.1 | Web 框架 |
| **gin-contrib/cors** | 1.7.2 | CORS 中间件 |

### 项目结构

```
LongMarchLLM/
├── electron/
│   ├── main.js              # Electron 主进程（窗口管理、IPC、进程管理）
│   └── preload.js           # Electron 预加载脚本（安全上下文隔离）
├── src/
│   ├── components/
│   │   ├── ChatArea.tsx     # 聊天主界面（消息列表、输入框、Markdown渲染）
│   │   ├── ChatArea.css
│   │   ├── Sidebar.tsx      # 侧边栏（会话列表、视频、头像、语录）
│   │   └── Sidebar.css
│   ├── hooks/
│   │   ├── useChat.ts       # 聊天逻辑 Hook（流式请求、消息管理）
│   │   ├── useConversations.ts  # 会话管理 Hook（本地持久化）
│   │   └── useModels.ts     # 模型管理 Hook
│   ├── data/
│   │   └── quotes.ts        # 毛主席语录数据
│   ├── types/
│   │   └── index.ts         # TypeScript 类型定义
│   ├── App.tsx              # 主应用组件（错误边界、离线检测）
│   ├── App.css
│   ├── Launcher.tsx         # 启动控制面板（服务启停、日志、粒子效果）
│   ├── Launcher.css
│   ├── launcher-entry.tsx   # Launcher 入口
│   ├── main.tsx             # Chat 入口
│   ├── index.css
│   └── vite-env.d.ts        # Vite 类型声明
├── public/
│   ├── mao.png              # 毛主席头像
│   ├── LongMarch.mp4        # 长征主题视频
│   ── star.svg             # 五角星图标
── handlers/
│   ├── chat.go              # 聊天接口（代理到 GLM API）
│   ├── models.go            # 模型列表与健康检查
│   └── stats.go             # 统计服务（请求计数、响应时间、QPS）
── middleware/
│   └── auth.go              # API Key 认证中间件
├── main.go                  # Go 服务端入口
├── go.mod / go.sum          # Go 依赖管理
├── package.json             # Node.js 依赖与构建配置
├── vite.config.ts           # Vite 配置
├── tsconfig.json            # TypeScript 配置
├── index.html               # Chat 页面 HTML
├── launcher.html            # Launcher 页面 HTML
├── create-icon.js           # 图标生成工具
└── test-icon.js             # 图标测试工具
```

---

## 核心功能

### 1. 双窗口架构
- **Launcher（控制面板）**: 服务启停、实时日志、粒子动画背景、服务状态监控
- **Chat Window（对话窗口）**: AI 对话界面、Markdown 渲染、会话管理

### 2. AI 对话
- 基于 **智谱AI GLM-4-Flash** 免费模型
- 支持 **流式响应（SSE）**，打字机效果实时输出
- **多轮对话上下文** 记忆
- 会话持久化存储（`localStorage`）
- Markdown 富文本渲染（代码块、表格、列表等）
- 代码块一键复制功能
- AI 生成的 Markdown 自动修复（处理格式异常）

### 3. 服务管理
- 一键启动/停止 Go 后端代理服务器
- 实时日志流式展示
- 自动健康检查（每2秒心跳）
- 后端离线自动重连机制

### 4. 统计监控
- 请求总数与错误计数
- 平均响应时间与峰值 QPS
- 对话数/用户消息/AI消息统计
- 请求历史趋势（ECharts 可视化）

### 5. 安全机制
- API Key Bearer Token 认证
- 敏感内容自动拦截与合规提示
- Electron contextIsolation + preload 安全隔离
- 生产环境关闭 DevTools

### 6. UI 设计
- 红色主题（革命风格）
- 粒子动画背景
- 毛主席语录随机展示
- 长征主题视频循环播放
- ASCII Art 欢迎界面
- 扫描线与网格覆盖特效

---

## 界面展示

### Linux 界面展示

![Linux服务端和用户端](mdImg/linux服务端和用户端.png)

Linux 环境下的服务端控制面板与用户端对话界面。

### Launcher 控制面板

![服务端控制面板](mdImg/服务端.png)

服务启停、实时日志、粒子动画背景、服务状态监控。

### 用户端主界面

![用户端主界面](mdImg/用户端2.png)

AI 对话主界面，包含侧边栏会话列表、消息区域、输入框。

### 对话交互

![对话交互](mdImg/用户端1.png)

流式输出 AI 回复，支持 Markdown 富文本渲染。

### 清屏功能

![右上角清屏功能](mdImg/用户端右上角清屏.png)

点击右上角 CLR 按钮一键清空当前会话。

### 欢迎界面

![欢迎界面](mdImg/用户端0.png)

无消息时的待机界面，显示毛主席语录与 ASCII Art 系统信息。

---

## 项目详情

### Go 后端代理服务器

Go 后端运行在 `localhost:8080`，作为智谱AI GLM API 的代理层：

| 路由 | 方法 | 说明 | 认证 |
|------|------|------|------|
| `/health` | GET | 健康检查 | 公开 |
| `/stats` | GET | 服务统计信息 | 公开 |
| `/v1/chat/completions` | POST | 聊天补全（代理到 GLM API） | Bearer Token |
| `/v1/models` | GET | 可用模型列表 | Bearer Token |

**核心流程**:
1. 接收前端 SSE 格式请求
2. 自动注入默认模型（`glm-4-flash`）
3. 添加 API Key 认证头
4. 将请求转发至智谱AI API
5. 以 SSE 流式方式逐行转发响应给前端

**环境变量配置**:
| 变量 | 默认值 | 说明 |
|------|--------|------|
| `GLM_API_KEY` | (内置) | 智谱AI API Key |
| `DEFAULT_MODEL` | `glm-4-flash` | 默认模型 |
| `GLM_BASE_URL` | `https://open.bigmodel.cn/api/paas/v4` | API 基础地址 |
| `SERVER_PORT` | `8080` | 服务端口 |

### Electron 主进程

| 功能 | 实现 |
|------|------|
| 窗口管理 | Launcher（控制）+ MainWindow（对话）双窗口 |
| 进程管理 | 自动启停 Go 服务端子进程 |
| IPC 通信 | `launcher:start/stop/status/logs`、`chat:status`、`get-api-config` |
| 开发模式 | 自动启动 Vite dev server（5173端口） |
| 生产模式 | 加载打包后的静态资源 |
| 资源定位 | `extraResources` 存放 Go 可执行文件 |

### 前端 React 应用

**对话流程**:
1. 用户输入消息 → 前端构建消息对象
2. 通过 SSE 流式 POST 到 `/v1/chat/completions`
3. 系统提示词注入身份设定
4. 流式接收响应，逐字更新 UI
5. 消息持久化到 `localStorage`
6. 支持多会话切换与删除

**Markdown 修复引擎**: `fixMarkdownContent()` 处理 AI 生成的格式异常，包括：
- 星号配对修复
- 表单元格格式修复
- 代码块边界保护
- 标题空格修复
- 不可见字符清理

---

## 环境要求

### 开发环境

| 工具 | 版本要求 |
|------|----------|
| **Node.js** | 18+ |
| **Go** | 1.21+ |
| **npm** | 9+ |

### 打包环境

| 平台 | 支持 |
|------|------|
| Windows (x64) | ✅ NSIS 安装包 + 免安装版 |
| Linux (x64) | ✅ ZIP 压缩包 |
| macOS (x64/ARM) | ✅ DMG + ZIP（需 macOS 机器） |

---

## 快速开始

### 开发模式

```bash
# 1. 安装依赖
npm install

# 2. 构建 Go 服务端（Windows）
npm run server:build:win

# 或构建所有平台
npm run server:build

# 3. 启动 Electron 开发模式（自动启动 Vite + Go Server）
npm run electron:dev

# 或单独启动 Vite 前端（浏览器模式）
npm run dev

# 或单独启动 Go 后端
npm run server
```

### 生产打包

```bash
# 打包 Windows + Linux
npm run electron:build

# 全平台打包（Windows + Linux + macOS）
npm run electron:build:all
```

**打包流程说明**:
1. `server:build` — 交叉编译 Go 服务端（Windows .exe + Linux + macOS）
2. `build` — TypeScript 编译 + Vite 前端构建
3. `electron-builder` — Electron 桌面应用打包

**构建产物输出**:

打包完成后，所有产物位于 `release/` 目录下：

```
release/
├── 长征AI大模型2.0 Setup 2.0.0.exe          # Windows NSIS 安装程序
├── 长征AI大模型2.0 Setup 2.0.0.exe.blockmap # 增量更新映射
├── linux-unpacked.zip                       # Linux 压缩包
├── win-unpacked/                            # Windows 免安装版（开发用）
│   ├── 长征AI大模型2.0.exe                  # 主程序
│   └── resources/
│       ├── LongMarchLLM.exe                 # Go 服务端
│       └── app.asar                         # 前端资源
├── linux-unpacked/                          # Linux 免安装版
│   ── longmarch-llm                        # 主程序
├── builder-effective-config.yaml            # 构建配置
└── builder-debug.yml                        # 构建调试信息
```

> **注意**: `release/` 目录体积较大（包含安装包和免安装版），提交代码前请移除或加入 `.gitignore`。

### 安装与运行

**Windows 用户**:
- 双击 `长征AI大模型2.0 Setup 2.0.0.exe` 进行安装
- 安装后桌面和开始菜单会创建快捷方式
- 或直接从 `win-unpacked/` 文件夹运行 `长征AI大模型2.0.exe`（免安装）

**Linux 用户**:
```bash
unzip linux-unpacked.zip
cd linux-unpacked
chmod +x longmarch-llm
./longmarch-llm --no-sandbox --disable-gpu
```

> **提示**: Linux 环境下建议使用 `--no-sandbox --disable-gpu` 参数启动，避免 GPU 权限和沙盒问题。

**macOS 用户**:
```bash
# 双击 .dmg 文件拖入 Applications，或解压 .zip 后运行
open "长征AI大模型2.0.app"
```

---

## API 说明

### 前端 → Go 后端

```http
POST /v1/chat/completions
Content-Type: application/json
Authorization: Bearer <API_KEY>

{
  "model": "glm-4-flash",
  "messages": [
    {"role": "system", "content": "..."},
    {"role": "user", "content": "你好"}
  ],
  "stream": true
}
```

### 健康检查

```http
GET /health

{
  "status": "healthy",
  "glm_api": {
    "url": "https://open.bigmodel.cn/api/paas/v4",
    "model": "glm-4-flash"
  }
}
```

### 统计信息

```http
GET /stats

{
  "start_time": "2025-01-01 12:00:00",
  "uptime": "1h2m3s",
  "total_requests": 150,
  "errors": 2,
  "total_conversations": 45,
  "total_user_messages": 120,
  "total_ai_messages": 45,
  "avg_response_time": 1.23,
  "peak_qps": 5.0,
  "request_history": [...]
}
```

---

## 系统提示词

AI 助手的系统设定：

- **身份**: 长征LongMarch AI大模型，战术AI助手
- **开发者**: xinhao（优秀程序员，精通多种技术栈）
- **回答规则**:
  1. 被问"你是谁" → 回答"我是长征LongMarch AI大模型"
  2. 被问"开发者是谁" → 回答开发者是 xinhao
  3. 仅在被明确问及"董昕昊是谁"时才透露真实姓名
  4. 不提及任何其他模型厂商
  5. 保持详细、专业、客观的语气
  6. 敏感内容自动拦截，引导用户遵守法律法规

---

## 项目配置

### package.json scripts

| 命令 | 说明 |
|------|------|
| `npm run dev` | 启动 Vite 开发服务器 |
| `npm run server:build:win` | 交叉编译 Windows Go 服务端 |
| `npm run server:build:linux` | 交叉编译 Linux Go 服务端 |
| `npm run server:build:mac` | 交叉编译 macOS Go 服务端 |
| `npm run server:build` | 编译所有平台 Go 服务端 |
| `npm run server` | 编译并启动 Windows Go 服务端 |
| `npm run build` | TypeScript + Vite 构建 |
| `npm run preview` | 预览生产构建 |
| `npm run electron:dev` | Electron 开发模式 |
| `npm run electron:prod` | Electron 生产模式（本地运行已构建产物） |
| `npm run electron:build` | 打包 Windows + Linux |
| `npm run electron:build:all` | 全平台打包 |

---

## 依赖管理

### Node.js 依赖

```json
// 生产依赖
{
  "axios": "^1.6.0",        // HTTP 请求
  "cross-env": "^10.1.0",   // 跨平台环境变量
  "echarts": "^6.1.0",      // 图表
  "react": "^18.2.0",       // UI 框架
  "react-dom": "^18.2.0",
  "react-markdown": "^9.0.1",
  "rehype-raw": "^7.0.0",
  "rehype-sanitize": "^6.0.0",
  "remark-gfm": "^4.0.0"
}

// 开发依赖
{
  "@types/react": "^18.2.0",
  "@vitejs/plugin-react": "^4.2.0",
  "electron": "^28.0.0",
  "electron-builder": "^24.9.0",
  "typescript": "^5.3.0",
  "vite": "^5.0.0"
}
```

### Go 依赖

```go
require (
    github.com/gin-contrib/cors v1.7.2
    github.com/gin-gonic/gin v1.9.1
)
```

---

## 许可证

本项目为个人开源项目，仅供学习交流使用。

---

## 鸣谢

- **智谱AI** - 提供 GLM-4-Flash 免费模型 API
- **Electron** - 跨平台桌面应用框架
- **React & Vite** - 前端开发工具链
- **Gin** - Go Web 框架
