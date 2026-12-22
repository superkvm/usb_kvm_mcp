# SuperKVM MCP

English version: [mcp-api.en.md](mcp-api.en.md)

MCP 端口默认 `50081`。本地离线版默认 `50080`。`50081` 默认只接受来自 `50080` 控制页的连接。

端点：`http://127.0.0.1:50081/mcp`。

使用前：启动 Web 服务，打开控制页，完成串口与视频连接。

截图和即时录像按设备最大能力采集。`width`、`height` 只表示输出分辨率。省略时输出也按最大能力。例如输入 1080，仍可输出 64。

`capture_av` 取的是过去画面，页面只保留最长边 1280 的滚动缓冲，避免持续按最高分辨率抓帧把内存打满。

## 工具

| 工具 | 作用 |
| --- | --- |
| `move_mouse` | 发送坐标 |
| `click_mouse` | 左键 / 右键 / 中键点击 |
| `scroll_mouse` | 上滚轮 / 下滚轮 |
| `type_text` | 输入字符或字符串 |
| `get_usb_direction` | 查询 U 盘方向 |
| `get_display_resolution` | 查询显示分辨率 |
| `get_device_version` | 查询软硬件版本 |
| `screenshot` | 获取图片 |
| `capture_video` | 获取指定时间的视频 |
| `capture_audio` | 获取指定时间的音频 |
| `capture_av` | 获取过去指定时间的音视频 |

鼠标坐标使用最近一次截图的输出像素，原点在左上角。先 `screenshot`，再按返回的 `width`、`height` 取点。

### 鼠标

`move_mouse`：`x`、`y`

`click_mouse`：`button` 为 `left` / `right` / `middle`。可选 `x`、`y`。

`scroll_mouse`：`direction` 为 `up` / `down`。可选 `steps`，默认 `1`。

### 键盘

`type_text`：`text` 为一个字符或一段字符串。

### 查询

`get_usb_direction`：无参数。需要串口已连接。返回 `direction` 为 `target` / `host` / `unknown`，`value` 为 `1` / `2`。

`get_display_resolution`：无参数。返回页面显示分辨率 `width`、`height`，适配方式 `fitMode`，以及当前视频采集分辨率 `sourceWidth`、`sourceHeight`。视频未连接时采集分辨率为 `0`。

`get_device_version`：无参数。需要串口已连接。返回固件版本 `firmware` / `firmwareRaw`，硬件版本 `hardware` / `hardwareRaw`，以及 Bootloader 版本 `bootloader` / `bootloaderRaw`。

### 媒体

`screenshot`：可选 `width`、`height`、`quality`。返回图片，以及输出宽高。

`capture_video`：`duration` 为秒。可选 `width`、`height`。返回视频地址。

`capture_audio`：`duration` 为秒。返回音频地址。

`capture_av`：`duration` 为秒，取调用前这段时间的音视频。可选 `width`、`height`。返回音视频地址。

对返回的 `url` 发 HTTP GET 即可下载。

## 会话

1. `POST /mcp`，方法 `initialize`，保存响应头 `mcp-session-id`。
2. `POST /mcp`，方法 `notifications/initialized`。
3. 之后请求带上 `Mcp-Session-Id`，调用 `tools/list`、`tools/call`。
