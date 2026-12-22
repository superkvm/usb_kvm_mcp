# Connect SuperKVM MCP from the Mac desktop app

Chinese version: [deepseek-mcp.zh.md](deepseek-mcp.zh.md)

The default MCP port is `50081`. The local offline build defaults to `50080`. Port `50081` accepts connections from the `50080` control page by default.

Use the DeepSeek Harness desktop app on Mac to call SuperKVM.

Start the SuperKVM Web service and open the control page first, then confirm:

```bash
curl -sS http://127.0.0.1:50081/mcp/health
```

Continue after `pageReady` is `true`. Screenshots, video, and audio also require the control page to finish video connection.

## 1. Install the desktop app

This machine uses the DeepSeek Harness desktop app. After installation, open `DeepSeek Harness`.

The configuration file is:

```text
~/.dsh/profiles/desktop/cordis.patch.yml
```

The desktop app uses the `desktop` profile. Do not write this configuration to `web` or `dsh-tui`.

The current default model is `deepseek-flash`, which is suitable for judging the screen and coordinates from screenshots.

## 2. Add SuperKVM MCP

Edit `~/.dsh/profiles/desktop/cordis.patch.yml`, keep existing entries, and make sure it contains:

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

Capture tools wait for the specified duration, so set `toolCallTimeoutMs` to `120000`.

After saving, the desktop app reconnects. If the tools do not appear, quit DeepSeek Harness completely and open it again.

## 3. Call from the desktop app

Make sure the control page is open and video is connected. Then start a new conversation in DeepSeek Harness and give a task directly, for example:

```text
Take a screenshot first, describe the screen, then move the mouse to the center of the screen.
```

Tool names look like `mcp__superkvm__screenshot`.

When testing mouse and keyboard, also watch the live view on the SuperKVM control page. When testing video and audio, open the media URL returned by the tool in a browser.
