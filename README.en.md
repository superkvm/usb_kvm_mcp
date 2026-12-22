# usb_kvm_mcp

Chinese version: [README.md](README.md)

SuperKVM MCP. The entry point is `/mcp` on the independent port `50081`.

The default MCP port is `50081`. The control page still uses the Web server port: `4173` is common for the development server, and the local offline build defaults to `50080`. Port `50081` accepts connections from the `50080` control page by default.

Offline port relationship:

```
  Harness / MCP client                 Browser
           |                              |
           | POST /mcp                    | open control page
           v                              v
  +------------------+ query / command    +------------------+
  | 127.0.0.1:50081  | -----------------> | 127.0.0.1:50080  |
  | MCP              | <----------------- | offline page     |
  | /mcp             | query result       | controls USB KVM |
  | /mcp/health      |                    +------------------+
  | /mcp/media/<id>  |                             |
  +------------------+                             | serial HID / UVC
                                                   v
                                          +------------------+
                                          | USB KVM hardware |
                                          | HID / disk / view|
                                          +------------------+
```

The query direction is `50081` to `50080`. The control page runs in the browser, picks up commands from `50081`, and returns results. Port `50081` accepts page connections from the local control page.

Capabilities:

- Mouse: coordinates, left/right/middle click, scroll wheel up/down
- Keyboard: type a character, type a string
- Query: USB disk direction, display resolution, software and hardware versions
- Media: video at a specified time, audio at a specified time, audio/video from the past specified time, images
- Media can specify an output resolution; input always uses the maximum capability

## Query tools

All three query tools take no arguments. Open the control page first, and confirm that `pageReady` is `true` at `http://127.0.0.1:50081/mcp/health`.

| Tool | Purpose | Prerequisite |
| --- | --- | --- |
| `get_usb_direction` | Query USB disk direction | Serial connected |
| `get_display_resolution` | Query display resolution | Control page open |
| `get_device_version` | Query software and hardware versions | Serial connected |

`get_usb_direction` returns `direction` (`target` / `host` / `unknown`) and `value` (`1` Target, `2` Host).

`get_display_resolution` returns the page display resolution `width`, `height`, the fit mode `fitMode`, and the current video capture resolution `sourceWidth`, `sourceHeight`. Capture resolution is `0` when video is not connected.

`get_device_version` returns firmware version `firmware` / `firmwareRaw`, hardware version `hardware` / `hardwareRaw`, and Bootloader version `bootloader` / `bootloaderRaw`.

## Start

Start the existing offline Web service. The Web service also starts MCP port `50081`.

After opening the control page, you can call `http://127.0.0.1:50081/mcp` through a harness. Querying USB disk direction and software/hardware versions requires the serial port to be connected. Screenshots, video, and audio also require video to be connected.

For DeepSeek Harness configuration, see `deepseek-mcp.en.md`.

## Endpoints

The MCP address is `http://127.0.0.1:50081`:

- MCP: `/mcp`
- Media files: `/mcp/media/<id>`
- Health check: `/mcp/health`

For details, see `mcp-api.en.md`. For Mac desktop integration, see `deepseek-mcp.en.md`.
