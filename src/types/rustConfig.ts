export type AppMode = 'tray_only' | 'tray_hybrid' | 'floating';
export type NetworkBackend = 'sysinfo' | 'win32_api';
export type SpeedUnit = 'bytes' | 'bits';
export type WidgetTheme = 'dark_acrylic' | 'light_mica' | 'high_contrast';
export type TrafficProfileId = 'idle' | 'browsing' | 'streaming_4k' | 'gaming_download' | 'custom';
export type GithubReleaseTrigger = 'tag' | 'push_main';

export interface RustAppConfig {
  appName: string;
  mode: AppMode;
  backend: NetworkBackend;
  unit: SpeedUnit;
  refreshMs: 500 | 1000 | 2000;
  theme: WidgetTheme;
  opacity: number; // 170..255
  cornerRadius: number; // 0..16
  alwaysOnTop: boolean;
  ignoreVirtualAdapters: boolean;
  showSessionTotal: boolean;
  showSystemMetrics: boolean;
  enableAutostart: boolean;
  includeGithubRelease: boolean;
  githubTrigger: GithubReleaseTrigger;
  githubMultiArch: boolean;
}

export interface GeneratedFile {
  path: string;
  language: 'rust' | 'toml' | 'markdown' | 'yaml';
  description: string;
  content: string;
}

export interface TrafficSample {
  timestamp: number;
  downBps: number;
  upBps: number;
}

export const DEFAULT_CONFIG: RustAppConfig = {
  appName: 'net-speed-win',
  mode: 'tray_only',
  backend: 'win32_api',
  unit: 'bytes',
  refreshMs: 1000,
  theme: 'dark_acrylic',
  opacity: 230,
  cornerRadius: 10,
  alwaysOnTop: true,
  ignoreVirtualAdapters: true,
  showSessionTotal: true,
  showSystemMetrics: false,
  enableAutostart: true,
  includeGithubRelease: true,
  githubTrigger: 'push_main',
  githubMultiArch: false,
};
