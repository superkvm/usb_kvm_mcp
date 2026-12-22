# Mac 桌面端接入 SuperKVM MCP

English version: [deepseek-mcp.en.md](deepseek-mcp.en.md)

MCP 端口默认 `50081`。本地离线版默认 `50080`。`50081` 默认只接受来自 `50080` 控制页的连接。

在 Mac 上用 DeepSeek Harness 桌面端调用 SuperKVM。

先启动 SuperKVM Web 服务并打开控制页，确认：

```bash
curl -sS http://127.0.0.1:50081/mcp/health
```

`pageReady` 为 `true` 后再继续。截图、视频、音频还需要控制页完成视频连接。

## 1. 安装桌面端

本机使用 DeepSeek Harness 桌面应用。安装后打开 `DeepSeek Harness`。

配置写在：

```text
~/.dsh/profiles/desktop/cordis.patch.yml
```

桌面端使用 `desktop` profile。不要把这份配置写到 `web` 或 `dsh-tui`。

当前默认模型是 `deepseek-flash`，适合根据截图判断画面和坐标。

## 2. 写入 SuperKVM MCP

编辑 `~/.dsh/profiles/desktop/cordis.patch.yml`，保留已有条目，并确保包含：

```yaml
- id: mcp-manager
  name: "@deepseek-ai/dsh-mcp-manager"
  config:
    servers:
      superkvm:
        transport: streamable-http
        url: http://127.0.0.1:50081/mcp
        enabled: true
        toolCallTimeoutMs: 120000
```

采集类工具会等待指定时长，所以把 `toolCallTimeoutMs` 设为 `120000`。

保存后桌面端会重新连接。如果工具没有出现，完全退出后重新打开 DeepSeek Harness。

## 3. 在桌面端调用

先保证控制页已打开，视频已连接。然后在 DeepSeek Harness 新开一轮对话，直接下任务，例如：

```text
先截一张图，说明画面内容，再把鼠标移到画面中心。
```

工具名形如 `mcp__superkvm__screenshot`。

测试键鼠时，同时看 SuperKVM 控制页上的实时画面。测试视频、音频时，用浏览器打开工具返回的媒体地址。
