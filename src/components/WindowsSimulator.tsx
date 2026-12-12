import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Activity, ArrowDown, ArrowUp, RotateCcw, Wifi } from 'lucide-react';
import {
  RustAppConfig,
  TrafficProfileId,
  TrafficSample,
} from '../types/rustConfig';
import { formatBytesTotal, formatSpeed } from '../utils/rustGenerator';

interface WindowsSimulatorProps {
  config: RustAppConfig;
  onChangeConfig: (next: RustAppConfig) => void;
}

const PROFILES: { id: TrafficProfileId; label: string; downRange: [number, number]; upRange: [number, number] }[] = [
  { id: 'idle', label: 'Nghỉ', downRange: [12_000, 85_000], upRange: [4_000, 24_000] },
  { id: 'browsing', label: 'Lướt web', downRange: [950_000, 4_600_000], upRange: [180_000, 720_000] },
  { id: 'streaming_4k', label: 'Stream 4K', downRange: [14_000_000, 28_500_000], upRange: [450_000, 1_100_000] },
  { id: 'gaming_download', label: 'Tải Game', downRange: [62_000_000, 96_000_000], upRange: [1_800_000, 4_200_000] },
  { id: 'custom', label: 'Tự chỉnh', downRange: [0, 0], upRange: [0, 0] },
];

export const WindowsSimulator: React.FC<WindowsSimulatorProps> = ({
  config,
  onChangeConfig,
}) => {
  const [profile, setProfile] = useState<TrafficProfileId>('streaming_4k');
  const [customDownMb, setCustomDownMb] = useState(24.5);
  const [customUpMb, setCustomUpMb] = useState(4.2);

  const [downBps, setDownBps] = useState(18_400_000);
  const [upBps, setUpBps] = useState(640_000);
  const [peakDownBps, setPeakDownBps] = useState(18_400_000);
  const [sessionRx, setSessionRx] = useState(142_500_000);
  const [sessionTx, setSessionTx] = useState(8_400_000);
  const [cpuPct, setCpuPct] = useState(14.2);
  const [ramPct, setRamPct] = useState(48.6);

  const [history, setHistory] = useState<TrafficSample[]>(() => {
    const now = Date.now();
    return Array.from({ length: 28 }, (_, i) => ({
      timestamp: now - (27 - i) * 1000,
      downBps: 14_000_000 + Math.sin(i * 0.45) * 4_000_000,
      upBps: 550_000 + Math.cos(i * 0.5) * 150_000,
    }));
  });

  // Simulated Windows desktop widget position and tray state
  const desktopRef = useRef<HTMLDivElement>(null);
  const [widgetPos, setWidgetPos] = useState({ x: 36, y: 36 });
  const [widgetVisible, setWidgetVisible] = useState(true);
  const [trayMenuOpen, setTrayMenuOpen] = useState(config.mode === 'tray_only');
  const [autostartChecked, setAutostartChecked] = useState(config.enableAutostart);
  const [probeStatus, setProbeStatus] = useState<string | null>(null);
  const dragOffset = useRef<{ dx: number; dy: number } | null>(null);

  useEffect(() => {
    setAutostartChecked(config.enableAutostart);
  }, [config.enableAutostart]);

  useEffect(() => {
    if (config.mode === 'tray_only') {
      setTrayMenuOpen(true);
    } else if (config.mode === 'floating') {
      setTrayMenuOpen(false);
    }
  }, [config.mode]);

  // Real-time traffic ticker synchronized with config.refreshMs
  useEffect(() => {
    const timer = window.setInterval(() => {
      let nextDown = 0;
      let nextUp = 0;

      if (profile === 'custom') {
        const jitterDown = (Math.random() - 0.5) * 0.08 * customDownMb * 1024 * 1024;
        const jitterUp = (Math.random() - 0.5) * 0.08 * customUpMb * 1024 * 1024;
        nextDown = Math.max(0, customDownMb * 1024 * 1024 + jitterDown);
        nextUp = Math.max(0, customUpMb * 1024 * 1024 + jitterUp);
      } else {
        const p = PROFILES.find((item) => item.id === profile) ?? PROFILES[0];
        nextDown =
          p.downRange[0] + Math.random() * (p.downRange[1] - p.downRange[0]);
        nextUp = p.upRange[0] + Math.random() * (p.upRange[1] - p.upRange[0]);
      }

      const dt = config.refreshMs / 1000;
      setDownBps(nextDown);
      setUpBps(nextUp);
      setPeakDownBps((prev) => Math.max(prev, nextDown));
      setSessionRx((prev) => prev + nextDown * dt);
      setSessionTx((prev) => prev + nextUp * dt);
      setCpuPct((prev) => Math.min(96, Math.max(4, prev + (Math.random() - 0.5) * 3.5)));
      setRamPct((prev) => Math.min(92, Math.max(28, prev + (Math.random() - 0.5) * 0.8)));

      setHistory((prev) => [
        ...prev.slice(-27),
        { timestamp: Date.now(), downBps: nextDown, upBps: nextUp },
      ]);
    }, config.refreshMs);

    return () => window.clearInterval(timer);
  }, [profile, customDownMb, customUpMb, config.refreshMs]);

  const handleWidgetPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('button')) return;
    const container = desktopRef.current;
    if (!container) return;
    const rect = container.getBoundingClientRect();
    dragOffset.current = {
      dx: e.clientX - rect.left - widgetPos.x,
      dy: e.clientY - rect.top - widgetPos.y,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handleWidgetPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragOffset.current || !desktopRef.current) return;
    const rect = desktopRef.current.getBoundingClientRect();
    const maxX = Math.max(12, rect.width - 248);
    const maxY = Math.max(12, rect.height - 135);
    const nx = Math.min(maxX, Math.max(12, e.clientX - rect.left - dragOffset.current.dx));
    const ny = Math.min(maxY, Math.max(12, e.clientY - rect.top - dragOffset.current.dy));
    setWidgetPos({ x: nx, y: ny });
  };

  const handleWidgetPointerUp = () => {
    dragOffset.current = null;
  };

  const runBrowserProbe = async () => {
    setProbeStatus('Đang kiểm tra kết nối trình duyệt...');
    try {
      const start = performance.now();
      const resp = await fetch(window.location.href, { cache: 'no-store' });
      const buf = await resp.arrayBuffer();
      const elapsedSec = Math.max(0.005, (performance.now() - start) / 1000);
      const navConn = (navigator as Navigator & { connection?: { downlink?: number } }).connection;

      // Combine observed payload timing or browser NetworkInformation downlink estimate
      const measuredBps =
        navConn && typeof navConn.downlink === 'number' && navConn.downlink > 0
          ? (navConn.downlink * 1_000_000) / 8
          : Math.max(150_000, buf.byteLength / elapsedSec);

      setProfile('custom');
      setCustomDownMb(Number((measuredBps / (1024 * 1024)).toFixed(1)));
      setCustomUpMb(Number(Math.max(0.5, (measuredBps / (1024 * 1024)) * 0.25).toFixed(1)));
      setProbeStatus(
        `Đã đồng bộ băng thông ước tính: ${formatSpeed(measuredBps, config.unit === 'bits')}`
      );
    } catch {
      setProbeStatus('Không thể đo trực tiếp trong khung xem trước; đang dùng mô phỏng.');
    }
  };

  const useBits = config.unit === 'bits';
  const alpha = Number((config.opacity / 255).toFixed(2));

  const widgetStyle = useMemo<React.CSSProperties>(() => {
    if (config.theme === 'light_mica') {
      return {
        backgroundColor: `rgba(248, 250, 252, ${alpha})`,
        borderColor: 'rgba(15, 23, 42, 0.14)',
        borderRadius: `${config.cornerRadius}px`,
        color: '#0f172a',
      };
    }
    if (config.theme === 'high_contrast') {
      return {
        backgroundColor: 'rgba(0, 0, 0, 1)',
        borderColor: 'rgba(255, 255, 255, 0.85)',
        borderRadius: `${config.cornerRadius}px`,
        color: '#ffffff',
      };
    }
    return {
      backgroundColor: `rgba(20, 24, 32, ${alpha})`,
      borderColor: 'rgba(255, 255, 255, 0.16)',
      borderRadius: `${config.cornerRadius}px`,
      color: '#f8fafc',
    };
  }, [config.theme, alpha, config.cornerRadius]);

  const downColorClass =
    config.theme === 'light_mica'
      ? 'text-emerald-600'
      : config.theme === 'high_contrast'
        ? 'text-emerald-300'
        : 'text-emerald-400';

  const upColorClass =
    config.theme === 'light_mica'
      ? 'text-sky-600'
      : config.theme === 'high_contrast'
        ? 'text-cyan-300'
        : 'text-sky-400';

  // Sparkline SVG paths
  const sparkline = useMemo(() => {
    const w = 600;
    const h = 92;
    const maxVal = Math.max(
      100_000,
      ...history.map((s) => Math.max(s.downBps, s.upBps))
    );
    const toPoints = (getter: (s: TrafficSample) => number) =>
      history
        .map((s, i) => {
          const x = (i / Math.max(1, history.length - 1)) * w;
          const y = h - 8 - (getter(s) / maxVal) * (h - 18);
          return `${x.toFixed(1)},${y.toFixed(1)}`;
        })
        .join(' ');

    const downPts = toPoints((s) => s.downBps);
    const upPts = toPoints((s) => s.upBps);
    const downArea = `0,${h} ${downPts} ${w},${h}`;

    return { downPts, upPts, downArea, maxVal };
  }, [history]);

  return (
    <div className="space-y-4">
      {/* Toolbar: Traffic Scenarios */}
      <div className="bg-white border border-slate-200 rounded-lg p-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-md">
          {PROFILES.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setProfile(item.id);
                setProbeStatus(null);
              }}
              className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                profile === item.id
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={runBrowserProbe}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Activity className="w-3.5 h-3.5 text-blue-600" />
            <span>Đo thử trình duyệt</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setSessionRx(0);
              setSessionTx(0);
              setPeakDownBps(downBps);
            }}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            title="Đặt lại bộ đếm phiên"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Đặt lại</span>
          </button>
        </div>
      </div>

      {profile === 'custom' && (
        <div className="bg-white border border-slate-200 rounded-lg px-4 py-3 grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-slate-700">Giả lập Download</span>
              <span className="font-mono tabular-nums text-emerald-700 font-medium">
                {customDownMb.toFixed(1)} MB/s
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={125}
              step={0.5}
              value={customDownMb}
              onChange={(e) => setCustomDownMb(Number(e.target.value))}
              className="w-full accent-emerald-600 cursor-pointer"
            />
          </div>

          <div className="space-y-1">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-slate-700">Giả lập Upload</span>
              <span className="font-mono tabular-nums text-sky-700 font-medium">
                {customUpMb.toFixed(1)} MB/s
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={40}
              step={0.2}
              value={customUpMb}
              onChange={(e) => setCustomUpMb(Number(e.target.value))}
              className="w-full accent-sky-600 cursor-pointer"
            />
          </div>
        </div>
      )}

      {probeStatus && (
        <p className="text-xs text-slate-600 px-1">{probeStatus}</p>
      )}

      {/* Windows 11 Desktop Canvas */}
      <div
        ref={desktopRef}
        onClick={() => setTrayMenuOpen(false)}
        className="relative h-[340px] rounded-lg border border-slate-200 overflow-hidden select-none bg-gradient-to-br from-slate-900 via-slate-800 to-blue-950"
      >
        {/* Subtle Windows 11 Bloom Geometry */}
        <div
          aria-hidden="true"
          className="absolute inset-0 opacity-45 pointer-events-none"
          style={{
            backgroundImage:
              'radial-gradient(circle at 72% 38%, rgba(56, 189, 248, 0.35), transparent 48%), radial-gradient(circle at 26% 68%, rgba(37, 99, 235, 0.38), transparent 52%)',
          }}
        />

        {/* Desktop Hint */}
        <div className="absolute top-3.5 right-4 text-right pointer-events-none">
          <p className="text-[11px] font-medium text-slate-300/80">
            {config.mode === 'tray_only'
              ? 'Mô phỏng Windows 11 · Chế độ chạy ẩn dưới khay hệ thống (System Tray)'
              : 'Mô phỏng màn hình Windows 11 · Kéo thả widget bằng chuột'}
          </p>
        </div>

        {/* Simulated Application Window Behind Widget */}
        <div className="absolute left-8 right-8 top-14 bottom-16 rounded-lg border border-white/10 bg-slate-950/45 backdrop-blur-sm p-4 pointer-events-none hidden sm:block">
          <div className="flex items-center justify-between border-b border-white/10 pb-2.5 mb-3">
            <span className="text-xs font-medium text-slate-300">
              Cửa sổ làm việc (ví dụ: Trình duyệt / Game)
            </span>
            <span className="text-[11px] text-slate-400">
              {config.mode === 'tray_only'
                ? 'Không che màn hình · Bấm biểu tượng góc phải dưới để xem'
                : config.alwaysOnTop
                  ? 'Widget luôn nổi ở lớp trên cùng'
                  : 'Widget ở lớp thường'}
            </span>
          </div>
          <div className="grid grid-cols-3 gap-3 opacity-60">
            <div className="h-16 rounded bg-white/5 border border-white/5" />
            <div className="h-16 rounded bg-white/5 border border-white/5" />
            <div className="h-16 rounded bg-white/5 border border-white/5" />
          </div>
        </div>

        {/* Draggable Rust egui Floating Widget */}
        {config.mode !== 'tray_only' && (widgetVisible ? (
          <div
            onPointerDown={handleWidgetPointerDown}
            onPointerMove={handleWidgetPointerMove}
            onPointerUp={handleWidgetPointerUp}
            onClick={(e) => e.stopPropagation()}
            style={{
              ...widgetStyle,
              transform: `translate3d(${widgetPos.x}px, ${widgetPos.y}px, 0)`,
            }}
            className="absolute top-0 left-0 z-20 border shadow-xl backdrop-blur-md px-3 py-2 cursor-grab active:cursor-grabbing min-w-[216px]"
          >
            <div className="flex items-center justify-between gap-4">
              <div className="font-mono tabular-nums text-[13px] leading-5 space-y-0.5">
                <div className={`font-medium ${downColorClass}`}>
                  ↓ {formatSpeed(downBps, useBits).padStart(9, ' ')}
                </div>
                <div className={`font-medium ${upColorClass}`}>
                  ↑ {formatSpeed(upBps, useBits).padStart(9, ' ')}
                </div>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() =>
                    onChangeConfig({
                      ...config,
                      unit: config.unit === 'bytes' ? 'bits' : 'bytes',
                    })
                  }
                  title="Đổi Bytes/s và bits/s"
                  className={`w-6 h-6 text-[11px] font-mono font-semibold rounded border transition-colors cursor-pointer ${
                    config.theme === 'light_mica'
                      ? 'border-slate-300 bg-slate-200/70 hover:bg-slate-300 text-slate-800'
                      : 'border-white/15 bg-white/10 hover:bg-white/20 text-white'
                  }`}
                >
                  {useBits ? 'b' : 'B'}
                </button>
                <button
                  type="button"
                  onClick={() => setWidgetVisible(false)}
                  title={
                    config.mode === 'tray_hybrid'
                      ? 'Thu gọn xuống khay hệ thống'
                      : 'Ẩn widget mô phỏng'
                  }
                  className={`w-6 h-6 text-xs font-medium rounded border transition-colors cursor-pointer ${
                    config.theme === 'light_mica'
                      ? 'border-slate-300 bg-slate-200/70 hover:bg-slate-300 text-slate-800'
                      : 'border-white/15 bg-white/10 hover:bg-white/20 text-white'
                  }`}
                >
                  {config.mode === 'tray_hybrid' ? '—' : '×'}
                </button>
              </div>
            </div>

            {config.showSessionTotal && (
              <div
                className={`mt-1.5 pt-1 border-t font-mono tabular-nums text-[10.5px] ${
                  config.theme === 'light_mica'
                    ? 'border-slate-200 text-slate-600'
                    : 'border-white/10 text-slate-400'
                }`}
              >
                Phiên: ↓ {formatBytesTotal(sessionRx)} · ↑ {formatBytesTotal(sessionTx)}
              </div>
            )}

            {config.showSystemMetrics && (
              <div
                className={`font-mono tabular-nums text-[10.5px] ${
                  config.theme === 'light_mica' ? 'text-slate-600' : 'text-slate-400'
                }`}
              >
                CPU {cpuPct.toFixed(1)}% · RAM {ramPct.toFixed(1)}%
              </div>
            )}
          </div>
        ) : (
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
            <div className="pointer-events-auto bg-slate-900/85 border border-white/15 text-slate-100 rounded-lg px-4 py-2.5 flex items-center gap-3">
              <span className="text-xs">
                {config.mode === 'tray_hybrid'
                  ? 'Widget đã thu gọn xuống System Tray ở góc phải Taskbar.'
                  : 'Widget đã đóng trong bản mô phỏng.'}
              </span>
              <button
                type="button"
                onClick={() => setWidgetVisible(true)}
                className="px-2.5 py-1 text-xs font-medium bg-blue-600 hover:bg-blue-500 text-white rounded transition-colors cursor-pointer whitespace-nowrap"
              >
                Mở lại
              </button>
            </div>
          </div>
        ))}

        {/* Windows 11 System Tray Context Menu */}
        {trayMenuOpen && config.mode !== 'floating' && (
          <div
            onClick={(e) => e.stopPropagation()}
            className="absolute right-3 bottom-12 z-30 w-60 bg-slate-900/95 backdrop-blur-md border border-white/15 rounded-lg shadow-2xl py-1.5 text-xs text-slate-100"
          >
            <div className="px-3 py-1.5 border-b border-white/10 font-mono tabular-nums text-[11px] text-slate-200">
              ↓ {formatSpeed(downBps, useBits)} | ↑ {formatSpeed(upBps, useBits)}
            </div>
            {config.mode === 'tray_only' && config.showSessionTotal && (
              <div className="px-3 py-1 border-b border-white/10 font-mono tabular-nums text-[10.5px] text-slate-400">
                Phiên: ↓ {formatBytesTotal(sessionRx)} · ↑ {formatBytesTotal(sessionTx)}
              </div>
            )}
            {config.mode === 'tray_hybrid' && (
              <button
                type="button"
                onClick={() => {
                  setWidgetVisible((v) => !v);
                  setTrayMenuOpen(false);
                }}
                className="w-full text-left px-3 py-2 hover:bg-white/10 transition-colors cursor-pointer"
              >
                {widgetVisible ? 'Ẩn cửa sổ nổi' : 'Hiện cửa sổ nổi'}
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                onChangeConfig({
                  ...config,
                  unit: config.unit === 'bytes' ? 'bits' : 'bytes',
                });
                if (config.mode === 'tray_hybrid') setTrayMenuOpen(false);
              }}
              className="w-full text-left px-3 py-2 hover:bg-white/10 transition-colors cursor-pointer"
            >
              Đổi đơn vị ({useBits ? 'Mbps → MB/s' : 'MB/s → Mbps'})
            </button>
            {config.mode === 'tray_only' && config.showSessionTotal && (
              <button
                type="button"
                onClick={() => {
                  setSessionRx(0);
                  setSessionTx(0);
                }}
                className="w-full text-left px-3 py-2 hover:bg-white/10 transition-colors cursor-pointer"
              >
                Đặt lại bộ đếm phiên
              </button>
            )}
            {config.enableAutostart && (
              <button
                type="button"
                onClick={() => setAutostartChecked((v) => !v)}
                className="w-full text-left px-3 py-2 hover:bg-white/10 transition-colors flex items-center justify-between cursor-pointer"
              >
                <span>Khởi động cùng Windows</span>
                <span className="font-mono text-emerald-400">
                  {autostartChecked ? '✓' : ''}
                </span>
              </button>
            )}
            <div className="my-1 border-t border-white/10" />
            <button
              type="button"
              onClick={() => {
                setWidgetVisible(false);
                setTrayMenuOpen(false);
              }}
              className="w-full text-left px-3 py-2 text-rose-300 hover:bg-white/10 transition-colors cursor-pointer"
            >
              Thoát NetPulse
            </button>
          </div>
        )}

        {/* Windows 11 Taskbar */}
        <div
          onClick={(e) => e.stopPropagation()}
          className="absolute bottom-0 inset-x-0 h-11 bg-slate-950/85 backdrop-blur-md border-t border-white/10 px-4 flex items-center justify-between text-slate-200"
        >
          <div className="w-24 hidden sm:block" />

          {/* Center Pinned Taskbar Icons */}
          <div className="flex items-center gap-2">
            <div
              className="w-7 h-7 rounded flex items-center justify-center bg-white/10"
              title="Windows Start"
            >
              <div className="grid grid-cols-2 gap-0.5 w-3.5 h-3.5">
                <span className="bg-sky-400 rounded-[1px]" />
                <span className="bg-sky-400 rounded-[1px]" />
                <span className="bg-sky-500 rounded-[1px]" />
                <span className="bg-sky-500 rounded-[1px]" />
              </div>
            </div>
            <div className="w-7 h-7 rounded bg-white/5 border border-white/10" />
            <div className="w-7 h-7 rounded bg-white/5 border border-white/10" />
          </div>

          {/* Right System Tray */}
          <div className="flex items-center gap-2.5 text-[11px]">
            {config.mode !== 'floating' && (
              <button
                type="button"
                onClick={() => setTrayMenuOpen((v) => !v)}
                title={`NetPulse: ↓ ${formatSpeed(downBps, useBits)} | ↑ ${formatSpeed(upBps, useBits)}`}
                className={`flex items-center gap-1.5 px-2 py-1 rounded transition-colors cursor-pointer ${
                  trayMenuOpen ? 'bg-white/20' : 'hover:bg-white/10'
                }`}
              >
                <span className="inline-flex items-center gap-0.5 font-mono text-[10px]">
                  <ArrowDown
                    className={`w-3 h-3 ${
                      downBps > 10_240 ? 'text-emerald-400' : 'text-slate-400'
                    }`}
                  />
                  <ArrowUp
                    className={`w-3 h-3 ${
                      upBps > 10_240 ? 'text-sky-400' : 'text-slate-400'
                    }`}
                  />
                </span>
                <span className="font-mono tabular-nums text-[10.5px] text-slate-200 hidden md:inline">
                  {formatSpeed(downBps, useBits)}
                </span>
              </button>
            )}
            <Wifi className="w-3.5 h-3.5 text-slate-300" />
            <div className="text-right leading-tight font-mono tabular-nums text-[10px] text-slate-300">
              <div>09:42</div>
              <div className="text-slate-400">12/12/2026</div>
            </div>
          </div>
        </div>
      </div>

      {/* 4-column Tabular KPI Strip + Sparkline */}
      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-slate-200 border-b border-slate-200">
          <div className="p-4">
            <div className="text-xs text-slate-500">Tải xuống hiện tại</div>
            <div className="mt-1 font-mono tabular-nums text-lg font-semibold text-emerald-700">
              {formatSpeed(downBps, useBits)}
            </div>
          </div>
          <div className="p-4">
            <div className="text-xs text-slate-500">Tải lên hiện tại</div>
            <div className="mt-1 font-mono tabular-nums text-lg font-semibold text-sky-700">
              {formatSpeed(upBps, useBits)}
            </div>
          </div>
          <div className="p-4">
            <div className="text-xs text-slate-500">Đỉnh tải xuống</div>
            <div className="mt-1 font-mono tabular-nums text-lg font-semibold text-slate-900">
              {formatSpeed(peakDownBps, useBits)}
            </div>
          </div>
          <div className="p-4">
            <div className="text-xs text-slate-500">Tổng lưu lượng phiên</div>
            <div className="mt-1 font-mono tabular-nums text-sm font-semibold text-slate-900 pt-1">
              ↓ {formatBytesTotal(sessionRx)} · ↑ {formatBytesTotal(sessionTx)}
            </div>
          </div>
        </div>

        <div className="p-4">
          <div className="flex items-center justify-between text-xs text-slate-500 mb-2">
            <span>Biểu đồ băng thông thời gian thực</span>
            <div className="flex items-center gap-4 font-mono tabular-nums">
              <span className="text-emerald-700">Download</span>
              <span className="text-sky-700">Upload</span>
              <span>Đỉnh thang đo: {formatSpeed(sparkline.maxVal, useBits)}</span>
            </div>
          </div>

          <svg
            viewBox="0 0 600 92"
            preserveAspectRatio="none"
            className="w-full h-24 overflow-visible"
            aria-label="Biểu đồ tốc độ mạng"
          >
            <line x1="0" y1="24" x2="600" y2="24" stroke="#e2e8f0" strokeDasharray="3 3" />
            <line x1="0" y1="56" x2="600" y2="56" stroke="#e2e8f0" strokeDasharray="3 3" />
            <polygon points={sparkline.downArea} fill="rgba(16, 185, 129, 0.10)" />
            <polyline
              fill="none"
              stroke="#059669"
              strokeWidth="2"
              strokeLinejoin="round"
              points={sparkline.downPts}
            />
            <polyline
              fill="none"
              stroke="#0284c7"
              strokeWidth="1.75"
              strokeLinejoin="round"
              points={sparkline.upPts}
            />
          </svg>
        </div>
      </div>
    </div>
  );
};
