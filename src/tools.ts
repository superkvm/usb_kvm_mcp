export interface ToolDef {
  name: string;
  description: string;
  inputSchema: Record<string, unknown>;
}

const emptyObject = {
  type: 'object',
  properties: {},
  additionalProperties: false,
};

const outputSizeProps = {
  width: {
    type: 'integer',
    minimum: 1,
    maximum: 3840,
    description: 'Output width in pixels. Independent of the input capture size. Omit for maximum output.',
  },
  height: {
    type: 'integer',
    minimum: 1,
    maximum: 2160,
    description: 'Output height in pixels. Independent of the input capture size. Omit for maximum output.',
  },
};

const durationProp = {
  duration: {
    type: 'number',
    minimum: 0.5,
    maximum: 20,
    description: 'Duration in seconds.',
  },
};

export const TOOLS: ToolDef[] = [
  {
    name: 'move_mouse',
    description: 'Move the pointer to screenshot pixel coordinates through CH9329 serial HID.',
    inputSchema: {
      type: 'object',
      properties: {
        x: { type: 'number', description: 'X in screenshot pixels.' },
        y: { type: 'number', description: 'Y in screenshot pixels.' },
      },
      required: ['x', 'y'],
      additionalProperties: false,
    },
  },
  {
    name: 'click_mouse',
    description: 'Click left, right, or middle mouse button through CH9329 serial HID. Optional x/y are screenshot pixels.',
    inputSchema: {
      type: 'object',
      properties: {
        button: { type: 'string', enum: ['left', 'right', 'middle'] },
        clicks: { type: 'integer', minimum: 1, maximum: 5, default: 1 },
        x: { type: 'number' },
        y: { type: 'number' },
      },
      required: ['button'],
      additionalProperties: false,
    },
  },
  {
    name: 'scroll_mouse',
    description: 'Scroll the wheel up or down through CH9329 serial HID.',
    inputSchema: {
      type: 'object',
      properties: {
        direction: { type: 'string', enum: ['up', 'down'] },
        steps: { type: 'integer', minimum: 1, maximum: 20, default: 1 },
      },
      required: ['direction'],
      additionalProperties: false,
    },
  },
  {
    name: 'type_text',
    description: 'Type one character or a string through CH9329 serial HID keyboard reports. US ASCII.',
    inputSchema: {
      type: 'object',
      properties: {
        text: { type: 'string', description: 'A single character or a string.' },
        delayMs: { type: 'integer', minimum: 0, maximum: 1000, default: 30 },
      },
      required: ['text'],
      additionalProperties: false,
    },
  },
  {
    name: 'press_keys',
    description: 'Press a key chord through CH9329 serial HID using KeyboardEvent.code names.',
    inputSchema: {
      type: 'object',
      properties: {
        keys: { type: 'array', items: { type: 'string' }, minItems: 1 },
        holdMs: { type: 'integer', minimum: 0, maximum: 1000, default: 50 },
      },
      required: ['keys'],
      additionalProperties: false,
    },
  },
  {
    name: 'get_usb_direction',
    description: 'Read the current USB disk direction from the serial device. target=1, host=2.',
    inputSchema: emptyObject,
  },
  {
    name: 'get_display_resolution',
    description:
      'Read the current page display resolution. width/height are the display size. sourceWidth/sourceHeight are the live UVC capture size used by screenshots.',
    inputSchema: emptyObject,
  },
  {
    name: 'get_device_version',
    description: 'Read firmware, hardware, and bootloader versions from the serial device.',
    inputSchema: emptyObject,
  },
  {
    name: 'set_usb_direction',
    description: 'Switch USB disk direction between target and host through the serial protocol.',
    inputSchema: {
      type: 'object',
      properties: {
        direction: { type: 'string', enum: ['target', 'host'] },
      },
      required: ['direction'],
      additionalProperties: false,
    },
  },
  {
    name: 'restart_kvm',
    description: 'Restart the KVM device through the serial protocol.',
    inputSchema: emptyObject,
  },
  {
    name: 'capture_video',
    description:
      'Record video for the specified duration from the UVC stream. Optional width/height set the output resolution. Input always uses the device maximum.',
    inputSchema: {
      type: 'object',
      properties: {
        ...durationProp,
        ...outputSizeProps,
      },
      required: ['duration'],
      additionalProperties: false,
    },
  },
  {
    name: 'capture_audio',
    description: 'Record audio for the specified duration from the UVC/USB audio stream.',
    inputSchema: {
      type: 'object',
      properties: durationProp,
      required: ['duration'],
      additionalProperties: false,
    },
  },
  {
    name: 'capture_av',
    description:
      'Return audio+video from the past specified duration. Optional width/height set the output resolution. Input always uses the device maximum.',
    inputSchema: {
      type: 'object',
      properties: {
        ...durationProp,
        ...outputSizeProps,
      },
      required: ['duration'],
      additionalProperties: false,
    },
  },
  {
    name: 'screenshot',
    description:
      'Capture a still picture from the UVC video. Optional width/height set the output resolution. Input always uses the device maximum. Absolute mouse coordinates use this image pixel space.',
    inputSchema: {
      type: 'object',
      properties: {
        quality: { type: 'integer', minimum: 1, maximum: 100, default: 85 },
        ...outputSizeProps,
      },
      additionalProperties: false,
    },
  },
];

export const TOOL_NAMES = new Set(TOOLS.map((tool) => tool.name));
