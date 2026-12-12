import React from 'react';
import { RustAppConfig } from '../types/rustConfig';

interface ConfigSidebarProps {
  config: RustAppConfig;
  onChange: (next: RustAppConfig) => void;
  onReset: () => void;
}

export const ConfigSidebar: React.FC<ConfigSidebarProps> = ({
  config,
  onChange,
  onReset,
}) => {
  const update = <K extends keyof RustAppConfig>(key: K, value: RustAppConfig[K]) => {
    onChange({ ...config, [key]: value });
  };

  const hasFloatingWindow = config.mode !== 'tray_only';

  return (
    <aside className="bg-white border border-slate-200 rounded-lg p-5 space-y-6">
      <div className="flex items-center justify-between border-b border-slate-100 pb-3">
        <h2 className="text-sm font-semibold text-slate-900">Cấu hình ứng dụng Rust</h2>
        <button
          type="button"
          onClick={onReset}
          className="text-xs font-medium text-slate-500 hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          Mặc định
        </button>
      </div>

      {/* Mode */}
      <div className="space-y-2">
        <label className="block text-xs font-medium text-slate-700">
          Kiểu chạy trên Windows
        </label>
        <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 rounded-md">
          <button
            type="button"
            onClick={() => update('mode', 'tray_only')}
            className={`px-2 py-2 text-xs font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
              config.mode === 'tray_only'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Chạy ẩn Tray
          </button>
          <button
            type="button"
            onClick={() => update('mode', 'tray_hybrid')}
            className={`px-2 py-2 text-xs font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
              config.mode === 'tray_hybrid'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Nổi + Tray
          </button>
          <button
            type="button"
            onClick={() => update('mode', 'floating')}
            className={`px-2 py-2 text-xs font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
              config.mode === 'floating'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Cửa sổ nổi
          </button>
        </div>
        <p className="text-xs text-slate-500 leading-relaxed">
          {config.mode === 'tray_only'
            ? 'Chạy ẩn hoàn toàn dưới khay hệ thống (winit + tray-icon), không tạo cửa sổ OpenGL, nhẹ tối đa.'
            : config.mode === 'tray_hybrid'
              ? 'Kết hợp widget nổi eframe và biểu tượng khay hệ thống tray-icon để thu gọn khi cần.'
              : 'Chỉ chạy một widget nổi tối giản bằng eframe, ít phụ thuộc nhất.'}
        </p>
      </div>

      {/* Network API Backend */}
      <div className="space-y-2">
        <label className="block text-xs font-medium text-slate-700">
          API đọc lưu lượng mạng
        </label>
        <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-md">
          <button
            type="button"
            onClick={() => update('backend', 'win32_api')}
            className={`px-2.5 py-2 text-xs font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
              config.backend === 'win32_api'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Win32 GetIfTable2
          </button>
          <button
            type="button"
            onClick={() => update('backend', 'sysinfo')}
            className={`px-2.5 py-2 text-xs font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
              config.backend === 'sysinfo'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Crate sysinfo
          </button>
        </div>
        <p className="text-xs text-slate-500 leading-relaxed">
          {config.backend === 'win32_api'
            ? 'Gọi thẳng Win32 IP Helper API qua crate windows, không cần crate sysinfo.'
            : 'Dùng API an toàn cấp cao từ crate sysinfo, dễ đọc và bảo trì.'}
        </p>
      </div>

      {/* Default Unit & Refresh Rate */}
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <label className="block text-xs font-medium text-slate-700">Đơn vị</label>
          <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-md">
            <button
              type="button"
              onClick={() => update('unit', 'bytes')}
              className={`py-1.5 text-xs font-mono font-medium rounded transition-colors cursor-pointer ${
                config.unit === 'bytes'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              MB/s
            </button>
            <button
              type="button"
              onClick={() => update('unit', 'bits')}
              className={`py-1.5 text-xs font-mono font-medium rounded transition-colors cursor-pointer ${
                config.unit === 'bits'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Mbps
            </button>
          </div>
        </div>

        <div className="space-y-1.5">
          <label className="block text-xs font-medium text-slate-700">Chu kỳ đo</label>
          <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 rounded-md">
            {([500, 1000, 2000] as const).map((ms) => (
              <button
                key={ms}
                type="button"
                onClick={() => update('refreshMs', ms)}
                className={`py-1.5 text-xs font-mono font-medium rounded transition-colors cursor-pointer ${
                  config.refreshMs === ms
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {ms === 500 ? '0.5s' : ms === 1000 ? '1s' : '2s'}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Floating Window Appearance */}
      {hasFloatingWindow && (
        <>
          <div className="space-y-2">
            <label className="block text-xs font-medium text-slate-700">
              Giao diện widget nổi
            </label>
            <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 rounded-md">
              <button
                type="button"
                onClick={() => update('theme', 'dark_acrylic')}
                className={`px-2 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
                  config.theme === 'dark_acrylic'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Tối
              </button>
              <button
                type="button"
                onClick={() => update('theme', 'light_mica')}
                className={`px-2 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
                  config.theme === 'light_mica'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Sáng
              </button>
              <button
                type="button"
                onClick={() => update('theme', 'high_contrast')}
                className={`px-2 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
                  config.theme === 'high_contrast'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Tương phản
              </button>
            </div>
          </div>

          <div className="space-y-3 pt-1">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-slate-700">Độ đục nền (Alpha)</span>
                <span className="font-mono tabular-nums text-slate-500">
                  {Math.round((config.opacity / 255) * 100)}%
                </span>
              </div>
              <input
                type="range"
                min={170}
                max={255}
                value={config.opacity}
                onChange={(e) => update('opacity', Number(e.target.value))}
                className="w-full accent-blue-600 cursor-pointer"
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-slate-700">Bo góc cửa sổ</span>
                <span className="font-mono tabular-nums text-slate-500">
                  {config.cornerRadius} px
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={16}
                value={config.cornerRadius}
                onChange={(e) => update('cornerRadius', Number(e.target.value))}
                className="w-full accent-blue-600 cursor-pointer"
              />
            </div>
          </div>
        </>
      )}

      {/* Feature Toggles */}
      <div className="space-y-2.5 pt-2 border-t border-slate-100">
        <span className="block text-xs font-medium text-slate-700">Tùy chọn tính năng</span>

        {hasFloatingWindow && (
          <label className="flex items-center justify-between gap-3 py-1 cursor-pointer select-none">
            <span className="text-xs text-slate-700">Luôn nằm trên cùng (Always on Top)</span>
            <input
              type="checkbox"
              checked={config.alwaysOnTop}
              onChange={(e) => update('alwaysOnTop', e.target.checked)}
              className="w-4 h-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500 cursor-pointer"
            />
          </label>
        )}

        <label className="flex items-center justify-between gap-3 py-1 cursor-pointer select-none">
          <span className="text-xs text-slate-700">Bỏ qua Loopback & card mạng ảo</span>
          <input
            type="checkbox"
            checked={config.ignoreVirtualAdapters}
            onChange={(e) => update('ignoreVirtualAdapters', e.target.checked)}
            className="w-4 h-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500 cursor-pointer"
          />
        </label>

        <label className="flex items-center justify-between gap-3 py-1 cursor-pointer select-none">
          <span className="text-xs text-slate-700">Theo dõi tổng lưu lượng phiên (↓ / ↑)</span>
          <input
            type="checkbox"
            checked={config.showSessionTotal}
            onChange={(e) => update('showSessionTotal', e.target.checked)}
            className="w-4 h-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500 cursor-pointer"
          />
        </label>

        {hasFloatingWindow && (
          <label className="flex items-center justify-between gap-3 py-1 cursor-pointer select-none">
            <span className="text-xs text-slate-700">Hiện thêm % CPU và RAM (sysinfo)</span>
            <input
              type="checkbox"
              checked={config.showSystemMetrics}
              onChange={(e) => update('showSystemMetrics', e.target.checked)}
              className="w-4 h-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500 cursor-pointer"
            />
          </label>
        )}

        <label className="flex items-center justify-between gap-3 py-1 cursor-pointer select-none">
          <span className="text-xs text-slate-700">Tự khởi động cùng Windows (Registry)</span>
          <input
            type="checkbox"
            checked={config.enableAutostart}
            onChange={(e) => update('enableAutostart', e.target.checked)}
            className="w-4 h-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500 cursor-pointer"
          />
        </label>

        <label className="flex items-center justify-between gap-3 py-1 cursor-pointer select-none">
          <span className="text-xs text-slate-700">
            Kèm GitHub Actions tự đóng gói Release (.exe)
          </span>
          <input
            type="checkbox"
            checked={config.includeGithubRelease}
            onChange={(e) => update('includeGithubRelease', e.target.checked)}
            className="w-4 h-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500 cursor-pointer"
          />
        </label>

        {config.includeGithubRelease && (
          <div className="pt-2 space-y-3 border-t border-slate-100">
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-700">
                Kích hoạt phát hành GitHub
              </label>
              <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-md">
                <button
                  type="button"
                  onClick={() => update('githubTrigger', 'push_main')}
                  className={`px-2 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
                    config.githubTrigger === 'push_main'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Mỗi lần push main
                </button>
                <button
                  type="button"
                  onClick={() => update('githubTrigger', 'tag')}
                  className={`px-2 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
                    config.githubTrigger === 'tag'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Chỉ khi tag v*
                </button>
              </div>
            </div>

            <label className="flex items-center justify-between gap-3 py-1 cursor-pointer select-none">
              <span className="text-xs text-slate-700">
                Build cả Windows x64 và ARM64
              </span>
              <input
                type="checkbox"
                checked={config.githubMultiArch}
                onChange={(e) => update('githubMultiArch', e.target.checked)}
                className="w-4 h-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500 cursor-pointer"
              />
            </label>
          </div>
        )}
      </div>
    </aside>
  );
};
