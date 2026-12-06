import { create } from 'zustand';

const DEV_MODE_STORAGE_KEY = 'tp_dev_mode';

function readInitialDevMode(): boolean {
  try {
    return typeof localStorage !== 'undefined' && localStorage.getItem(DEV_MODE_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

interface DevModeState {
  devMode: boolean;
  setDevMode: (enabled: boolean) => void;
  toggleDevMode: () => void;
}

export const useDevModeStore = create<DevModeState>((set) => ({
  devMode: readInitialDevMode(),
  setDevMode(enabled) {
    try {
      localStorage.setItem(DEV_MODE_STORAGE_KEY, enabled ? '1' : '0');
    } catch {
      // ignore storage failures
    }
    set({ devMode: enabled });
  },
  toggleDevMode() {
    set((prev) => {
      const next = !prev.devMode;
      try {
        localStorage.setItem(DEV_MODE_STORAGE_KEY, next ? '1' : '0');
      } catch {
        // ignore storage failures
      }
      return { devMode: next };
    });
  },
}));

/** Central inventory of UI features gated behind 开发者模式 (`tp_dev_mode`). */
export const DEV_MODE_CAPABILITIES = {
  commandPalette: '快捷命令面板 (⌘K)',
  e2ee: '端到端加密 (E2EE) 配置与解锁提示',
  webhooksAndOutbox: 'Webhook 推送、投递日志与 Outbox 重试',
  stripeDemo: '模拟收款字段与支付状态明细',
  dsar: 'DSAR 数据导出与遗忘删除',
  submissionIds: '答卷原始提交 ID',
  utmBuilder: '分享链接 UTM 追踪参数生成器',
  iframeEmbed: 'iframe 嵌入代码',
  wechatSdkStatus: '微信 JS-SDK 配置状态',
  customLlmConfig: '自定义 OpenAI 兼容 LLM 接口配置',
  hiddenField: '斜杠菜单隐藏字段与 prefillKey 显示',
  regexAndPrefill: '正则校验与 URL 预填配置',
  logicRawPreview: '逻辑与检查器中的原始字段/页面 ID 回退显示',
} as const;

export type DevModeCapability = keyof typeof DEV_MODE_CAPABILITIES;

export function isDevCapabilityEnabled(devMode: boolean, cap: DevModeCapability): boolean {
  return devMode && cap in DEV_MODE_CAPABILITIES;
}

export function useDevMode(): boolean {
  return useDevModeStore((s) => s.devMode);
}
