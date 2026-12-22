# usb_kvm_mcp

English version: [README.en.md](README.en.md)

SuperKVM MCP。入口为独立端口 `50081` 的 `/mcp`。

MCP 端口默认 `50081`。控制页仍使用 Web 服务端口：开发服务常见 `4173`，本地离线版默认 `50080`。`50081` 默认只接受来自 `50080` 控制页的连接。

离线版端口关系：

```
  Harness / MCP 客户端                 浏览器
           |                              |
           | POST /mcp                    | 打开控制页
           v                              v
  +------------------+ 查询 / 下发命令    +------------------+
  | 127.0.0.1:50081  | -----------------> | 127.0.0.1:50080  |
  | MCP              | <----------------- | 离线版控制页     |
  | /mcp             | 返回查询结果       | 控制 USB KVM     |
  | /mcp/health      |                    +------------------+
  | /mcp/media/<id>  |                             |
  +------------------+                             | 串口 HID / UVC
                                                   v
                                          +------------------+
                                          | USB KVM 硬件     |
                                          | 键鼠 / U盘 / 画面|
                                          +------------------+
```

查询方向是 `50081` 到 `50080`。控制页运行在浏览器中，会向 `50081` 领取命令并回传结果。`50081` 只接受来自本机控制页的页面连接。

能力：

- 鼠标：坐标、左/右/中键点击、上/下滚轮
- 键盘：输入字符、输入字符串
- 查询：U 盘方向、显示分辨率、软硬件版本
- 媒体：指定时间的视频、指定时间的音频、过去指定时间的音视频、图片
- 媒体可指定输出分辨率；输入始终按最大能力

## 查询接口

三个查询工具都无参数。调用前打开控制页，确认 `http://127.0.0.1:50081/mcp/health` 中 `pageReady` 为 `true`。

| 工具 | 作用 | 前置条件 |
| --- | --- | --- |
| `get_usb_direction` | 查询 U 盘方向 | 串口已连接 |
| `get_display_resolution` | 查询显示分辨率 | 控制页已打开 |
| `get_device_version` | 查询软硬件版本 | 串口已连接 |

`get_usb_direction` 返回 `direction`（`target` / `host` / `unknown`）和 `value`（`1` Target，`2` Host）。

`get_display_resolution` 返回页面显示分辨率 `width`、`height`，适配方式 `fitMode`，以及当前视频采集分辨率 `sourceWidth`、`sourceHeight`。视频未连接时采集分辨率为 `0`。

`get_device_version` 返回固件版本 `firmware` / `firmwareRaw`，硬件版本 `hardware` / `hardwareRaw`，以及 Bootloader 版本 `bootloader` / `bootloaderRaw`。

## 启动

启动现有 Web 离线版本服务即可。Web 服务会同时拉起 MCP 端口 `50081`：

打开控制页后即可通过 harness调用 `http://127.0.0.1:50081/mcp`。查询 U 盘方向和软硬件版本需要串口已连接；截图、视频、音频还需要视频已连接。

deepseek harness 的配置，见 `deepseek-mcp.zh.md`。英文版见 `deepseek-mcp.en.md`。

## 端点

MCP 地址为 `http://127.0.0.1:50081`：

- MCP: `/mcp`
- 媒体文件: `/mcp/media/<id>`
- 健康检查: `/mcp/health`

详细说明见 `mcp-api.zh.md`。Mac 桌面端接入见 `deepseek-mcp.zh.md`。英文版见 `mcp-api.en.md` 与 `deepseek-mcp.en.md`。
