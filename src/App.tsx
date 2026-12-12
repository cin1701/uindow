import React, { useEffect, useMemo, useState } from 'react';
import { Download } from 'lucide-react';
import { ConfigSidebar } from './components/ConfigSidebar';
import { SyntaxCode } from './components/SyntaxCode';
import { WindowsSimulator } from './components/WindowsSimulator';
import { DEFAULT_CONFIG, RustAppConfig } from './types/rustConfig';
import { generateRustProject } from './utils/rustGenerator';
import { buildZipBlob } from './utils/zip';

const STORAGE_KEY = 'netpulse_rust_config_v1';

export default function App() {
  const [config, setConfig] = useState<RustAppConfig>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        return { ...DEFAULT_CONFIG, ...JSON.parse(saved) };
      }
    } catch {
      // Ignore storage errors
    }
    return DEFAULT_CONFIG;
  });

  const files = useMemo(() => generateRustProject(config), [config]);
  const [activeFilePath, setActiveFilePath] = useState<string>('src/main.rs');

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(config));
    } catch {
      // Ignore storage errors
    }
  }, [config]);

  const activeFile = useMemo(
    () => files.find((f) => f.path === activeFilePath) ?? files[0],
    [files, activeFilePath]
  );

  const handleDownloadZip = () => {
    const entries = files.map((file) => ({
      name: `${config.appName}/${file.path}`,
      content: file.content,
    }));
    const blob = buildZipBlob(entries);
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${config.appName}-rust.zip`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* 3-Zone Top Bar */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <a
            href="#simulator"
            className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          >
            NetPulse Rust
          </a>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600">
            <a
              href="#simulator"
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              Mô phỏng
            </a>
            <a
              href="#source"
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              Mã nguồn
            </a>
            <a
              href="#architecture"
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              Kiến trúc Win32
            </a>
            <a
              href="#build"
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              Biên dịch .exe
            </a>
          </nav>

          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={handleDownloadZip}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Tải dự án (.zip)</span>
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-6 py-8 space-y-12">
        {/* Hero Intro */}
        <section className="space-y-2 border-b border-slate-200 pb-6">
          <div className="text-xs text-slate-500 flex flex-wrap items-center gap-2">
            <span>Rust Edition 2024</span>
            <span aria-hidden="true">·</span>
            <span>Windows 10 / 11</span>
            <span aria-hidden="true">·</span>
            <span>
              {config.backend === 'win32_api' ? 'Win32 GetIfTable2' : 'sysinfo 0.40'}
            </span>
            <span aria-hidden="true">·</span>
            <span>
              {config.mode === 'tray_hybrid' ? 'eframe + tray-icon' : 'eframe 0.38'}
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 text-balance max-w-3xl">
            App đo tốc độ sử dụng Internet cho Windows viết bằng Rust
          </h1>
          <p className="text-sm text-slate-600 max-w-2xl leading-relaxed">
            Tùy chỉnh giao diện cửa sổ nổi, khay hệ thống và API mạng trực tiếp bên dưới. Toàn bộ mã nguồn Rust và tệp cấu hình Cargo sẽ tự động cập nhật để bạn tải về biên dịch ra file thực thi độc lập.
          </p>
        </section>

        {/* Main Workspace: Configurator + Live Windows Simulator */}
        <section
          id="simulator"
          className="grid grid-cols-1 lg:grid-cols-[310px_minmax(0,1fr)] gap-6 items-start"
        >
          <ConfigSidebar
            config={config}
            onChange={setConfig}
            onReset={() => setConfig(DEFAULT_CONFIG)}
          />

          <WindowsSimulator config={config} onChangeConfig={setConfig} />
        </section>

        {/* Dynamic Rust Source Code Explorer */}
        <section id="source" className="space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 className="text-xl font-semibold text-slate-900">
                Mã nguồn dự án Rust ({files.length} tệp)
              </h2>
              <p className="text-sm text-slate-600 mt-0.5">
                Thay đổi bất kỳ tùy chọn nào ở bảng bên trái để xem code Rust thay đổi tương ứng.
              </p>
            </div>
            <button
              type="button"
              onClick={handleDownloadZip}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-slate-800 bg-white hover:bg-slate-100 border border-slate-300 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 text-slate-600" />
              <span>Tải toàn bộ gói ({config.appName}-rust.zip)</span>
            </button>
          </div>

          <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg overflow-x-auto">
            {files.map((file) => (
              <button
                key={file.path}
                type="button"
                onClick={() => setActiveFilePath(file.path)}
                className={`px-3 py-1.5 text-xs font-mono font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  activeFile.path === file.path
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {file.path}
              </button>
            ))}
          </div>

          <SyntaxCode file={activeFile} />
        </section>

        {/* Architecture Comparison */}
        <section id="architecture" className="space-y-4">
          <div>
            <h2 className="text-xl font-semibold text-slate-900">
              So sánh hai hướng triển khai API mạng trên Windows
            </h2>
            <p className="text-sm text-slate-600 mt-0.5">
              Chọn Win32 IP Helper khi cần tối ưu bộ nhớ tối đa, hoặc chọn sysinfo khi muốn mã nguồn ngắn gọn.
            </p>
          </div>

          <div className="bg-white border border-slate-200 rounded-lg overflow-x-auto">
            <table className="w-full text-left text-sm border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4">Tiêu chí</th>
                  <th className="py-3 px-4">Win32 GetIfTable2 (crate windows)</th>
                  <th className="py-3 px-4">Crate sysinfo (Networks)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-slate-700">
                <tr>
                  <td className="py-3 px-4 font-medium text-slate-900">Cơ chế đọc dữ liệu</td>
                  <td className="py-3 px-4">Gọi trực tiếp IP Helper API của nhân Windows</td>
                  <td className="py-3 px-4">Lớp bọc an toàn đa nền tảng</td>
                </tr>
                <tr>
                  <td className="py-3 px-4 font-medium text-slate-900">Mức RAM khi chạy</td>
                  <td className="py-3 px-4 font-mono tabular-nums">~1.8 – 3.0 MB</td>
                  <td className="py-3 px-4 font-mono tabular-nums">~4.0 – 6.5 MB</td>
                </tr>
                <tr>
                  <td className="py-3 px-4 font-medium text-slate-900">Lọc card mạng ảo</td>
                  <td className="py-3 px-4">Kiểm tra trực tiếp OperStatus, Type 24 và Description</td>
                  <td className="py-3 px-4">Lọc theo tên interface trả về</td>
                </tr>
                <tr>
                  <td className="py-3 px-4 font-medium text-slate-900">Mức độ an toàn</td>
                  <td className="py-3 px-4">Có khối unsafe nhỏ để đọc bảng MIB_IF_TABLE2 và FreeMibTable</td>
                  <td className="py-3 px-4">100% safe Rust</td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        {/* Build & Release Guide */}
        <section id="build" className="space-y-4 pb-8">
          <div>
            <h2 className="text-xl font-semibold text-slate-900">
              Hướng dẫn biên dịch ra file .exe trên Windows
            </h2>
            <p className="text-sm text-slate-600 mt-0.5">
              Sau khi tải gói dự án về và giải nén, chạy lần lượt các lệnh sau trong PowerShell.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-2">
              <div className="text-xs font-mono text-slate-500">01. Chuẩn bị toolchain</div>
              <h3 className="text-sm font-semibold text-slate-900">Cập nhật Rust mới nhất</h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                Crate eframe 0.38 yêu cầu trình biên dịch Rust mới (MSVC target trên Windows 10/11).
              </p>
              <pre className="mt-2 p-2.5 rounded bg-slate-950 text-slate-100 font-mono text-xs overflow-x-auto">
                rustup update
              </pre>
            </div>

            <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-2">
              <div className="text-xs font-mono text-slate-500">02. Biên dịch bản tối ưu</div>
              <h3 className="text-sm font-semibold text-slate-900">Build Release với LTO</h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                Cấu hình profile.release trong Cargo.toml tự động nén nhỏ kích thước file thực thi.
              </p>
              <pre className="mt-2 p-2.5 rounded bg-slate-950 text-slate-100 font-mono text-xs overflow-x-auto">
                cargo build --release
              </pre>
            </div>

            <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-2">
              <div className="text-xs font-mono text-slate-500">03. Chạy không hiện Console</div>
              <h3 className="text-sm font-semibold text-slate-900">File chạy độc lập</h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                Thuộc tính windows_subsystem ẩn hoàn toàn cửa sổ dòng lệnh màu đen khi mở app.
              </p>
              <pre className="mt-2 p-2.5 rounded bg-slate-950 text-slate-100 font-mono text-xs overflow-x-auto">
                target\release\{config.appName}.exe
              </pre>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
