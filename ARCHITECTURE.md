# MyBlog 架构说明

> Docsify 静态文档站 + 内嵌 MQTT 设备状态看板。纯前端、无构建步骤，所有文件直接作为 GitHub Pages 静态资源发布（`.nojekyll`）。

## 1. 总体架构

```mermaid
graph TB
    subgraph Browser["浏览器（运行时）"]
        subgraph Docsify["Docsify SPA：index.html"]
            CFG["window.$docsify 配置"]
            CORE["docsify.min.js<br/>路由 / 渲染"]
            NAV["_navbar.md"]
            COVER["_coverpage.md"]
            SIDE["_sidebar.md<br/>（根 / 子目录）"]
            SEARCH["search.min.js<br/>zoom-image / emoji<br/>copy-code / back-to-top<br/>prism 高亮"]
            MD["Markdown 文档<br/>README.md / testbench/*.md / clymene/*.md"]
        end
        subgraph MQTTWeb["状态监控（独立 HTML 应用）"]
            FRAME["mqttweb/README.md<br/>iframe 容器 + mqtt-frame.css"]
            APP["mqttweb/index.html<br/>+ app.js + lib/*.js"]
        end
    end

    subgraph Static["静态资源仓库（Git 管理，GitHub Pages 发布）"]
        ASSETS["assets/<br/>js 插件 / css 主题 / img"]
        DOCS["Markdown 源文件"]
        HTML["*.html 导出件<br/>（VSCode 预览导出，非站点入口）"]
        MQTTSRC["mqttweb/ 源码副本<br/>（源自 NanoHatOLED/tools/nanopi/web）"]
    end

    subgraph External["外部服务"]
        BROKER["broker.emqx.io:8084<br/>MQTT over WSS（公开 retain）"]
    end

    CFG --> CORE
    CORE --> NAV & COVER & SIDE & SEARCH & MD
    CORE --> ASSETS
    FRAME -->|iframe src=mqttweb/index.html| APP
    APP -->|WebSocket mqtt 子协议| BROKER
    DOCS --> MD
    MQTTSRC --> APP
    ASSETS --> CORE
```

## 2. 目录结构

```mermaid
graph LR
    ROOT["MyBlog/"]

    ROOT --> ENTRY["站点入口与 Docsify 配置"]
    ENTRY --> I["index.html<br/>（$docsify 配置 + 脚本引入）"]
    ENTRY --> S["_sidebar.md"]
    ENTRY --> N["_navbar.md"]
    ENTRY --> C["_coverpage.md"]
    ENTRY --> R["README.md<br/>（文档总目录）"]
    ENTRY --> NJ[".nojekyll"]

    ROOT --> ASSETS["assets/"]
    ASSETS --> AJ["js/<br/>docsify, search, emoji,<br/>zoom-image, copy-code,<br/>prism-* , sidebar-collapse,<br/>darklight-theme, back-to-top"]
    ASSETS --> AC["css/<br/>theme-simple(-dark), vue,<br/>sidebar.min, mqtt-frame"]
    ASSETS --> AI["img/<br/>logo, lab.ico, bg.jpg"]

    ROOT --> TB["testbench/<br/>9 篇工具使用文档 + 子 _sidebar.md"]
    ROOT --> CL["clymene/<br/>H1000 FPGA 验证文档 + 图片"]
    ROOT --> DM["demeter/<br/>4 个独立 HTML 页面（非 docsify 路由）<br/>protocol_structure / usb-command-protocol<br/>usb-uplink-protocol / pcm_explorer"]
    ROOT --> MW["mqttweb/<br/>状态监控单页应用"]
    MW --> MWI["index.html"]
    MW --> MWA["app.js<br/>（DOM / 配置 / 连接胶水）"]
    MW --> MWL["lib/<br/>mqtt311.js · fields.js<br/>state.js · client.js"]
    MW --> MWR["README.md<br/>（文档页，iframe 嵌入看板）"]
    MW --> MWC["style.css"]
    ROOT --> LEGACY["遗留/导出文件<br/>README.html, _*.html,<br/>testbench/*.html,<br/>index copy.html"]
```

## 3. Docsify 文档站

`index.html` 里只做两件事：定义 `window.$docsify`，按顺序加载本地 `assets/js/` 插件。

```mermaid
flowchart TD
    REQ["浏览器访问 / 或 /#/路径"] --> LOAD["index.html 加载 $docsify 配置"]
    LOAD --> ROUTER["docsify 路由解析 hash 路径"]

    ROUTER -->|"/"| COVER["_coverpage.md 封面"]
    ROUTER -->|"/README.md"| TOC["README.md 目录"]
    ROUTER -->|"/testbench/xxx.md"| SUB["子目录文档"]
    ROUTER -->|"/mqttweb/"| MW["mqttweb/README.md<br/>iframe 嵌入看板"]

    SUB --> SIDEBAR{"同级 _sidebar.md 存在?"}
    SIDEBAR -->|是| S1["testbench/_sidebar.md<br/>clymene/_sidebar.md"]
    SIDEBAR -->|否| S0["根 _sidebar.md"]

    ROUTER --> NAVBAR["_navbar.md<br/>loadNavbar + mergeNavbar"]
    ROUTER --> SEARCHIDX["search 插件<br/>索引 Markdown 正文"]

    MW --> IFRAME["iframe → mqttweb/index.html"]
    IFRAME --> DASH["状态看板应用"]

    subgraph PLUGINS["已引入插件"]
        P1["search.min.js"]
        P2["emoji.min.js"]
        P3["zoom-image.min.js"]
        P4["docsify-copy-code.js"]
        P5["prism-json.min.js<br/>（代码高亮）"]
        P6["vanilla-back-to-top.min.js"]
        P7["assets/css/mqtt-frame.css"]
    end

    PLUGINS -.增强.-> ROUTER
```

关键配置（[index.html](index.html)）：

| 配置 | 值 | 作用 |
|---|---|---|
| `name` / `logo` / `nameLink` | `TestBench Online` | 站点标题与 Logo |
| `loadSidebar` / `loadNavbar` / `coverpage` | `true` | 加载根目录 `_sidebar.md`、`_navbar.md`、`_coverpage.md` |
| `subMaxLevel` | `3` | 额外生成最多 3 级标题的目录 |
| `maxLevel` | `5` | 最大渲染标题层级 |
| `mergeNavbar` | `true` | 小屏将导航栏并入侧边栏 |
| `search` | `paths: 'auto'`, `depth: 5`, `maxAge: 86400000` | 全文搜索、缓存一天 |
| `auto2top` / `nativeEmoji` | `true` | 导航回顶、原生 emoji |

## 4. mqttweb 状态看板

独立 HTML 应用，不依赖 docsify。`mqttweb/README.md` 用 iframe 嵌它，隔离 docsify 的全局样式；`assets/css/mqtt-frame.css` 负责容器尺寸与圆角。源码实际维护在 NanoHatOLED 仓库 `tools/nanopi/web/`，改动后整目录同步到 `mqttweb/`。

### 4.1 模块分层

```mermaid
graph TB
    subgraph UI["表现层（仅 app.js 碰浏览器 API）"]
        APP["app.js<br/>DOM 渲染 / 表单 / 主题切换<br/>localStorage 读写<br/>事件绑定"]
        CSS["style.css"]
        IDX["index.html<br/>#status #cards #add-form<br/>#broker-url #path-input #theme"]
    end

    subgraph LOGIC["纯逻辑层（lib/，可在 Node 直接 require 测试）"]
        CLIENT["client.js · MQTTClient<br/>连接 / 心跳 / 退避重连状态机"]
        STATE["state.js · Store<br/>prefix 规范化 / topic→字段聚合"]
        FIELDS["fields.js · Fields<br/>设备识别 / 指标格式化 / 阈值配色"]
        PROTO["mqtt311.js · MQTT311<br/>CONNECT/SUBSCRIBE/PUBLISH/PING<br/>报文编解码（TextEncoder 字节流）"]
    end

    subgraph NET["浏览器网络"]
        WS["WebSocket(url, ['mqtt'])"]
        BRK["broker.emqx.io:8084/mqtt"]
    end

    IDX --> APP
    CSS --> APP
    APP --> CLIENT
    APP --> STATE
    APP --> FIELDS
    CLIENT --> PROTO
    CLIENT --> WS
    WS --> BRK
    STATE --> FIELDS
```

模块间导出方式统一为 UMD 风格：浏览器挂 `globalThis.X`（`MQTT311` / `Fields` / `Store` / `MQTTClient`），Node 下 `module.exports`。`index.html` 按 `mqtt311 → fields → state → client → app` 顺序加载，`app.js` 从 `window.*` 取依赖。

### 4.2 数据流

```mermaid
sequenceDiagram
    participant U as 用户
    participant A as app.js
    participant S as Store (state.js)
    participant C as MQTTClient (client.js)
    participant P as MQTT311 (mqtt311.js)
    participant B as broker.emqx.io

    U->>A: 填 Broker + 路径，点击"添加设备"
    A->>A: localStorage 保存 {url, prefixes}
    A->>S: createDevice(prefix)
    A->>C: new Client({url, filters})
    C->>P: 编码 CONNECT (clientId, keepalive, clean)
    C->>B: WebSocket 发送 CONNECT
    B-->>C: CONNACK
    C->>P: 编码 SUBSCRIBE
    C->>B: 订阅 <prefix>/stat/#
    B-->>C: SUBACK
    C-->>A: onState('connected')
    B-->>C: PUBLISH (retain) 指标
    C->>P: Reader 解包
    C-->>A: onMessage(topic, payload)
    A->>S: accept(device, topic, payload, now)
    S->>S: topicToKey → values[key]=payload
    A->>A: render()：Fields.identify / 格式化 / 阈值着色
    A->>U: 渲染卡片（CPU / 内存 / 磁盘 / 温度 …）
```

主题约定：`<prefix>/stat/<字段>`，只收 `stat/` 下单层字段；`-1` 为哨兵显示 `--`；超过 180s（3 轮采集）判为陈旧。

### 4.3 连接状态机（client.js）

```mermaid
stateDiagram-v2
    [*] --> idle
    idle --> connecting: connect()
    connecting --> connected: CONNACK rc=0
    connecting --> reconnecting: 超时/断开
    connecting --> fatal: CONNACK rc≠0（认证/参数）
    connected --> reconnecting: onclose / 心跳超时 / kick()
    reconnecting --> connecting: 退避 1/2/4/8/15/30s 后重试
    connected --> idle: disconnect()
    fatal --> [*]
```

### 4.4 设备类型识别与指标（fields.js）

| 判别特征 | 类型 | 说明 |
|---|---|---|
| 含 `load1` 或 `disk_total` | `nanopi` | NanoPi（本板采集） |
| 含 `mem` 或 `mem_free` | `t440` | T440 |
| 其它 | `generic` | 通用渲染 |

| 指标 | 类型 | 阈值（warn / crit） |
|---|---|---|
| `cpu` / `mem` / `disk` | 百分比 meter | 75 / 90 |
| 温度 | 数值 | 70 / 80 |
| `uptime` | 秒 → "N 天 N 小时" | — |

## 5. 外部依赖与发布

```mermaid
flowchart LR
    DEV["本地编辑 Markdown / mqttweb"] --> GIT["Git（branch: master）"]
    GIT --> GH["GitHub Pages<br/>.nojekyll 直出静态文件"]
    GH --> USER["浏览器"]
    USER -.WSS.-> EMQX["broker.emqx.io（公开匿名 broker）"]

    NANO["NanoHatOLED 仓库<br/>tools/nanopi/web/"] -->|"手动整目录同步"| GIT
    NANO -->|"每分钟 publish retain"| EMQX
```

- 所有 JS/CSS 均本地托管在 `assets/`，不依赖 CDN（`index.html` 中 CDN 引用已注释）。
- `.nojekyll` 跳过 Jekyll 处理，保留下划线开头的 `_sidebar.md` 等文件。
- 公开 broker `nustpq/` 命名空间可被任意人读取，只放指标不放凭据。

## 6. 现状观察（非运行路径，可清理）

- 根目录与 `testbench/`、`clymene/` 下的 `*.html`（`README.html`、`_sidebar.html`、`testbench/*.html` 等）是 VSCode Markdown 预览导出的静态页，含 `/* From extension vscode.github */` 样式，不是站点入口，当前均为未跟踪文件。
- `testbench/Firefly MCU FW Develop Env Setup.html` 无对应 `.md`；`testbench/Test Bench lab.html` 也无对应 `.md`。
- `clymene/Clymene (H1000) FPGA setup(use_local_img).md` 未被侧边栏/目录引用，属备用版本。
- `index copy.html` 是旧版 `index.html` 备份（多了 prism line-numbers CDN 样式），不参与加载。
- `assets/js/` 有 `prism-json.js` 与 `prism-json.min.js`（`index.html` 引用的是 `.min.js`），`prism-c/java/lua/python.min.js` 未被 `index.html` 加载。
- `assets/js/docsify-copy-code.js` 引入但 `$docsify` 中未配置（使用插件默认行为）；`docsify-darklight-theme.js`、`docsify-plugin-flexible-alerts.js`、`docsify-sidebar-collapse.min.js` 也未被 `index.html` 加载。
