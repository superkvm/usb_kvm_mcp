# SuperKVM MCP

Chinese version: [mcp-api.zh.md](mcp-api.zh.md)

The default MCP port is `50081`. The local offline build defaults to `50080`. Port `50081` accepts connections from the `50080` control page by default.

Endpoint: `http://127.0.0.1:50081/mcp`.

Before use: start the Web service, open the control page, and finish serial and video connection.

Screenshots and live recording capture at the device maximum capability. `width` and `height` only set the output resolution. If omitted, output also uses the maximum capability. For example, a 1080 input can still be output at 64.

`capture_av` returns past frames. The page keeps a rolling buffer with a longest side of 1280, so continuous capture at the highest resolution does not fill memory.

## Tools

| Tool | Purpose |
| --- | --- |
| `move_mouse` | Send coordinates |
| `click_mouse` | Left / right / middle click |
| `scroll_mouse` | Scroll wheel up / down |
| `type_text` | Type a character or a string |
| `get_usb_direction` | Query USB disk direction |
| `get_display_resolution` | Query display resolution |
| `get_device_version` | Query software and hardware versions |
| `screenshot` | Capture an image |
| `capture_video` | Capture video for a specified duration |
| `capture_audio` | Capture audio for a specified duration |
| `capture_av` | Capture audio/video from the past specified duration |

Mouse coordinates use the output pixels of the latest screenshot, with the origin at the top-left. Call `screenshot` first, then pick points using the returned `width` and `height`.

### Mouse

`move_mouse`: `x`, `y`

`click_mouse`: `button` is `left` / `right` / `middle`. Optional `x`, `y`.

`scroll_mouse`: `direction` is `up` / `down`. Optional `steps`, default `1`.

### Keyboard

`type_text`: `text` is one character or a string.

### Query

`get_usb_direction`: no arguments. Requires serial to be connected. Returns `direction` as `target` / `host` / `unknown`, and `value` as `1` / `2`.

`get_display_resolution`: no arguments. Returns the page display resolution `width`, `height`, the fit mode `fitMode`, and the current video capture resolution `sourceWidth`, `sourceHeight`. Capture resolution is `0` when video is not connected.

`get_device_version`: no arguments. Requires serial to be connected. Returns firmware version `firmware` / `firmwareRaw`, hardware version `hardware` / `hardwareRaw`, and Bootloader version `bootloader` / `bootloaderRaw`.

### Media

`screenshot`: optional `width`, `height`, `quality`. Returns the image and the output width and height.

`capture_video`: `duration` is in seconds. Optional `width`, `height`. Returns a video URL.

`capture_audio`: `duration` is in seconds. Returns an audio URL.

`capture_av`: `duration` is in seconds and takes audio/video from the period before the call. Optional `width`, `height`. Returns an audio/video URL.

Send HTTP GET to the returned `url` to download.

## Session

1. `POST /mcp` with method `initialize`, and save the `mcp-session-id` response header.
2. `POST /mcp` with method `notifications/initialized`.
3. After that, include `Mcp-Session-Id` on requests, and call `tools/list` and `tools/call`.
