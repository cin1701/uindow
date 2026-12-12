import { GeneratedFile, RustAppConfig } from '../types/rustConfig';

export function formatSpeed(bytesPerSec: number, useBits: boolean): string {
  const val = useBits ? bytesPerSec * 8 : bytesPerSec;
  const units = useBits
    ? ['bps', 'Kbps', 'Mbps', 'Gbps']
    : ['B/s', 'KB/s', 'MB/s', 'GB/s'];

  let v = Math.max(0, val);
  let idx = 0;
  while (v >= 1024 && idx < units.length - 1) {
    v /= 1024;
    idx += 1;
  }

  if (idx === 0) {
    return `${Math.round(v)} ${units[idx]}`;
  }
  return `${v.toFixed(1)} ${units[idx]}`;
}

export function formatBytesTotal(bytes: number): string {
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  let v = Math.max(0, bytes);
  let idx = 0;
  while (v >= 1024 && idx < units.length - 1) {
    v /= 1024;
    idx += 1;
  }
  if (idx <= 1) {
    return `${Math.round(v)} ${units[idx]}`;
  }
  return `${v.toFixed(2)} ${units[idx]}`;
}

function generateCargoToml(config: RustAppConfig): string {
  const deps: string[] = [
    `eframe = { version = "0.38", default-features = false, features = ["default_fonts", "glow"] }`,
  ];

  if (config.backend === 'win32_api') {
    deps.push(
      `windows = { version = "0.61", features = ["Win32_Foundation", "Win32_NetworkManagement_IpHelper", "Win32_NetworkManagement_Ndis"] }`
    );
  }

  if (config.backend === 'sysinfo' || config.showSystemMetrics) {
    const sysFeatures =
      config.backend === 'sysinfo' && config.showSystemMetrics
        ? `["network", "system"]`
        : config.backend === 'sysinfo'
          ? `["network"]`
          : `["system"]`;
    deps.push(`sysinfo = { version = "0.40", default-features = false, features = ${sysFeatures} }`);
  }

  if (config.mode === 'tray_hybrid') {
    deps.push(`tray-icon = "0.21"`);
    deps.push(`muda = "0.17"`);
  }

  if (config.enableAutostart) {
    deps.push(`winreg = "0.55"`);
  }

  return `[package]
name = "${config.appName}"
version = "0.1.0"
edition = "2024"
description = "Windows real-time internet speed monitor built with Rust"

[dependencies]
${deps.join('\n')}

[profile.release]
opt-level = "z"
lto = true
codegen-units = 1
strip = true
`;
}

function generateNetworkRs(config: RustAppConfig): string {
  if (config.backend === 'win32_api') {
    return `use std::ptr::null_mut;
use windows::Win32::NetworkManagement::IpHelper::{
    FreeMibTable, GetIfTable2, MIB_IF_ROW2, MIB_IF_TABLE2,
};
use windows::Win32::NetworkManagement::Ndis::IfOperStatusUp;

pub struct NetworkSampler {
    ignore_virtual: bool,
}

impl NetworkSampler {
    pub fn new(ignore_virtual: bool) -> Self {
        Self { ignore_virtual }
    }

    /// Đọc tổng byte nhận/gửi trực tiếp từ nhân Windows qua Win32 IP Helper API (GetIfTable2).
    /// Độ trễ cực thấp và không cần cấp phát lại danh sách mỗi lần quét.
    pub fn total_bytes(&mut self) -> (u64, u64) {
        let mut table_ptr: *mut MIB_IF_TABLE2 = null_mut();
        let status = unsafe { GetIfTable2(&mut table_ptr) };
        if status.is_err() || table_ptr.is_null() {
            return (0, 0);
        }

        let mut rx_total = 0u64;
        let mut tx_total = 0u64;

        unsafe {
            let num_entries = (*table_ptr).NumEntries as usize;
            let rows: &[MIB_IF_ROW2] =
                std::slice::from_raw_parts((*table_ptr).Table.as_ptr(), num_entries);

            for row in rows {
                // Chỉ lấy các interface đang hoạt động
                if row.OperStatus != IfOperStatusUp {
                    continue;
                }
                // Bỏ qua Software Loopback (Type = 24)
                if row.Type == 24 {
                    continue;
                }

                if self.ignore_virtual {
                    let desc_len = row
                        .Description
                        .iter()
                        .position(|&c| c == 0)
                        .unwrap_or(row.Description.len());
                    let desc = String::from_utf16_lossy(&row.Description[..desc_len]).to_lowercase();
                    if desc.contains("virtual")
                        || desc.contains("hyper-v")
                        || desc.contains("vmware")
                        || desc.contains("loopback")
                        || desc.contains("teredo")
                    {
                        continue;
                    }
                }

                rx_total = rx_total.saturating_add(row.InOctets);
                tx_total = tx_total.saturating_add(row.OutOctets);
            }

            FreeMibTable(table_ptr as _);
        }

        (rx_total, tx_total)
    }
}
`;
  }

  return `use sysinfo::Networks;

pub struct NetworkSampler {
    networks: Networks,
    ignore_virtual: bool,
}

impl NetworkSampler {
    pub fn new(ignore_virtual: bool) -> Self {
        let networks = Networks::new_with_refreshed_list()
            .expect("Không thể khởi tạo danh sách card mạng");
        Self {
            networks,
            ignore_virtual,
        }
    }

    pub fn total_bytes(&mut self) -> (u64, u64) {
        self.networks.refresh(true);
        let mut rx = 0u64;
        let mut tx = 0u64;

        for (name, data) in &self.networks {
            let lower = name.to_string_lossy().to_lowercase();
            if lower.contains("loopback") {
                continue;
            }
            if self.ignore_virtual
                && (lower.contains("vethernet")
                    || lower.contains("vmware")
                    || lower.contains("virtualbox")
                    || lower.contains("wsl"))
            {
                continue;
            }
            rx = rx.saturating_add(data.total_received());
            tx = tx.saturating_add(data.total_transmitted());
        }

        (rx, tx)
    }
}
`;
}

function generateAutostartRs(config: RustAppConfig): string {
  return `use std::io;
use winreg::RegKey;
use winreg::enums::{HKEY_CURRENT_USER, KEY_READ, KEY_WRITE};

const RUN_KEY_PATH: &str = r"Software\\Microsoft\\Windows\\CurrentVersion\\Run";
const APP_REG_NAME: &str = "${config.appName}";

pub fn is_enabled() -> bool {
    let hkcu = RegKey::predef(HKEY_CURRENT_USER);
    if let Ok(run_key) = hkcu.open_subkey_with_flags(RUN_KEY_PATH, KEY_READ) {
        return run_key.get_value::<String, _>(APP_REG_NAME).is_ok();
    }
    false
}

pub fn set_enabled(enable: bool) -> io::Result<()> {
    let hkcu = RegKey::predef(HKEY_CURRENT_USER);
    let (run_key, _) = hkcu.create_subkey_with_flags(RUN_KEY_PATH, KEY_WRITE)?;

    if enable {
        let exe_path = std::env::current_exe()?;
        let quoted = format!("\\"{}\\"", exe_path.display());
        run_key.set_value(APP_REG_NAME, &quoted)?;
    } else {
        let _ = run_key.delete_value(APP_REG_NAME);
    }

    Ok(())
}
`;
}

function generateTrayRs(config: RustAppConfig): string {
  return `use muda::{CheckMenuItem, Menu, MenuItem, PredefinedMenuItem};
use tray_icon::{Icon, TrayIcon, TrayIconBuilder};

pub struct TrayController {
    pub tray: TrayIcon,
    pub toggle_window_item: MenuItem,
    pub toggle_unit_item: MenuItem,
    ${config.enableAutostart ? 'pub autostart_item: CheckMenuItem,' : ''}
    pub quit_item: MenuItem,
}

impl TrayController {
    pub fn new(${config.enableAutostart ? 'autostart_checked: bool' : ''}) -> Result<Self, Box<dyn std::error::Error>> {
        let menu = Menu::new();
        let toggle_window_item = MenuItem::new("Hiện / Ẩn cửa sổ nổi", true, None);
        let toggle_unit_item = MenuItem::new("Đổi đơn vị (B/s ↔ bps)", true, None);
        ${
          config.enableAutostart
            ? 'let autostart_item = CheckMenuItem::new("Khởi động cùng Windows", true, autostart_checked, None);'
            : ''
        }
        let quit_item = MenuItem::new("Thoát NetPulse", true, None);

        menu.append(&toggle_window_item)?;
        menu.append(&toggle_unit_item)?;
        ${config.enableAutostart ? 'menu.append(&autostart_item)?;' : ''}
        menu.append(&PredefinedMenuItem::separator())?;
        menu.append(&quit_item)?;

        let icon = build_badge_icon(false)?;
        let tray = TrayIconBuilder::new()
            .with_menu(Box::new(menu))
            .with_tooltip("NetPulse — Đang đo tốc độ mạng...")
            .with_icon(icon)
            .build()?;

        Ok(Self {
            tray,
            toggle_window_item,
            toggle_unit_item,
            ${config.enableAutostart ? 'autostart_item,' : ''}
            quit_item,
        })
    }

    pub fn update_tooltip(&self, down_text: &str, up_text: &str, active_traffic: bool) {
        let tip = format!("↓ {down_text}  |  ↑ {up_text}");
        let _ = self.tray.set_tooltip(Some(tip));
        if let Ok(icon) = build_badge_icon(active_traffic) {
            let _ = self.tray.set_icon(Some(icon));
        }
    }
}

/// Tạo icon RGBA 16x16 trực tiếp trong bộ nhớ (không cần file .ico ngoài)
fn build_badge_icon(active_traffic: bool) -> Result<Icon, tray_icon::BadIcon> {
    let size = 16usize;
    let mut rgba = vec![0u8; size * size * 4];

    for y in 0..size {
        for x in 0..size {
            let idx = (y * size + x) * 4;
            // Vẽ mũi tên tải xuống bên trái & tải lên bên phải
            let is_down_arrow = (x == 4 && (3..=11).contains(&y))
                || (y == 10 && (3..=5).contains(&x))
                || (y == 11 && x == 4);
            let is_up_arrow = (x == 11 && (4..=12).contains(&y))
                || (y == 5 && (10..=12).contains(&x))
                || (y == 4 && x == 11);

            if is_down_arrow {
                rgba[idx..idx + 4].copy_from_slice(if active_traffic {
                    &[52, 211, 153, 255]
                } else {
                    &[148, 163, 184, 255]
                });
            } else if is_up_arrow {
                rgba[idx..idx + 4].copy_from_slice(if active_traffic {
                    &[56, 189, 248, 255]
                } else {
                    &[148, 163, 184, 255]
                });
            } else {
                // Nền bo nhẹ tối
                let border = x == 0 || y == 0 || x == size - 1 || y == size - 1;
                if !border {
                    rgba[idx..idx + 4].copy_from_slice(&[24, 28, 36, 235]);
                }
            }
        }
    }

    Icon::from_rgba(rgba, size as u32, size as u32)
}
`;
}

function generateMainRs(config: RustAppConfig): string {
  const height =
    56 + (config.showSessionTotal ? 18 : 0) + (config.showSystemMetrics ? 18 : 0);
  const width = config.showSessionTotal || config.showSystemMetrics ? 236 : 210;

  let fillRgba = `20, 24, 32, ${config.opacity}`;
  let strokeRgba = `255, 255, 255, 36`;
  let downRgb = `74, 222, 128`;
  let upRgb = `56, 189, 248`;
  let mutedRgb = `148, 163, 184`;

  if (config.theme === 'light_mica') {
    fillRgba = `248, 250, 252, ${config.opacity}`;
    strokeRgba = `15, 23, 42, 28`;
    downRgb = `22, 163, 74`;
    upRgb = `2, 132, 199`;
    mutedRgb = `71, 85, 105`;
  } else if (config.theme === 'high_contrast') {
    fillRgba = `0, 0, 0, 255`;
    strokeRgba = `255, 255, 255, 190`;
    downRgb = `0, 255, 136`;
    upRgb = `0, 212, 255`;
    mutedRgb = `226, 232, 240`;
  }

  const imports: string[] = [
    `#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]`,
    ``,
    `mod network;`,
  ];
  if (config.mode === 'tray_hybrid') {
    imports.push(`mod tray;`);
  }
  if (config.enableAutostart) {
    imports.push(`mod autostart;`);
  }

  imports.push(
    ``,
    `use eframe::egui;`,
    `use network::NetworkSampler;`,
    `use std::time::{Duration, Instant};`
  );
  if (config.showSystemMetrics) {
    imports.push(`use sysinfo::System;`);
  }
  if (config.mode === 'tray_hybrid') {
    imports.push(`use muda::MenuEvent;`);
    imports.push(`use tray::TrayController;`);
    imports.push(`use tray_icon::TrayIconEvent;`);
  }

  return `${imports.join('\n')}

fn main() -> eframe::Result {
    let options = eframe::NativeOptions {
        viewport: egui::ViewportBuilder::default()
            .with_inner_size([${width}.0, ${height}.0])
            .with_decorations(false)
            .with_transparent(true)
            ${config.alwaysOnTop ? '.with_always_on_top()' : ''}
            .with_resizable(false),
        ..Default::default()
    };

    eframe::run_native(
        "NetPulse Windows",
        options,
        Box::new(|_cc| Ok(Box::new(SpeedMeterApp::new()))),
    )
}

struct SpeedMeterApp {
    sampler: NetworkSampler,
    ${config.showSystemMetrics ? 'system: System,' : ''}
    ${config.mode === 'tray_hybrid' ? 'tray: Option<TrayController>,' : ''}
    ${config.mode === 'tray_hybrid' ? 'window_visible: bool,' : ''}
    last_update: Instant,
    prev_rx: u64,
    prev_tx: u64,
    ${config.showSessionTotal ? 'session_rx: u64,' : ''}
    ${config.showSessionTotal ? 'session_tx: u64,' : ''}
    down_bps: f64,
    up_bps: f64,
    use_bits: bool,
}

impl SpeedMeterApp {
    fn new() -> Self {
        let mut sampler = NetworkSampler::new(${config.ignoreVirtualAdapters});
        let (rx, tx) = sampler.total_bytes();
        ${
          config.mode === 'tray_hybrid'
            ? `let tray = TrayController::new(${config.enableAutostart ? 'autostart::is_enabled()' : ''}).ok();`
            : ''
        }

        Self {
            sampler,
            ${config.showSystemMetrics ? 'system: System::new_all(),' : ''}
            ${config.mode === 'tray_hybrid' ? 'tray,' : ''}
            ${config.mode === 'tray_hybrid' ? 'window_visible: true,' : ''}
            last_update: Instant::now(),
            prev_rx: rx,
            prev_tx: tx,
            ${config.showSessionTotal ? 'session_rx: 0,' : ''}
            ${config.showSessionTotal ? 'session_tx: 0,' : ''}
            down_bps: 0.0,
            up_bps: 0.0,
            use_bits: ${config.unit === 'bits'},
        }
    }

    fn update_metrics(&mut self) {
        let elapsed = self.last_update.elapsed().as_secs_f64();
        let interval_sec = ${(config.refreshMs / 1000).toFixed(1)};

        if elapsed >= interval_sec {
            let (curr_rx, curr_tx) = self.sampler.total_bytes();
            let delta_rx = curr_rx.saturating_sub(self.prev_rx);
            let delta_tx = curr_tx.saturating_sub(self.prev_tx);

            self.down_bps = delta_rx as f64 / elapsed;
            self.up_bps = delta_tx as f64 / elapsed;
            ${
              config.showSessionTotal
                ? `self.session_rx = self.session_rx.saturating_add(delta_rx);
            self.session_tx = self.session_tx.saturating_add(delta_tx);`
                : ''
            }
            self.prev_rx = curr_rx;
            self.prev_tx = curr_tx;
            self.last_update = Instant::now();
            ${config.showSystemMetrics ? 'self.system.refresh_cpu_usage();\n            self.system.refresh_memory();' : ''}
            ${
              config.mode === 'tray_hybrid'
                ? `if let Some(tray) = &self.tray {
                let d_str = format_speed(self.down_bps, self.use_bits);
                let u_str = format_speed(self.up_bps, self.use_bits);
                tray.update_tooltip(&d_str, &u_str, self.down_bps > 10_240.0 || self.up_bps > 10_240.0);
            }`
                : ''
            }
        }
    }
    ${
      config.mode === 'tray_hybrid'
        ? `
    fn handle_tray_events(&mut self, ctx: &egui::Context) {
        if let Some(tray) = &self.tray {
            while let Ok(event) = MenuEvent::receiver().try_recv() {
                if event.id == tray.toggle_window_item.id() {
                    self.window_visible = !self.window_visible;
                    ctx.send_viewport_cmd(egui::ViewportCommand::Visible(self.window_visible));
                } else if event.id == tray.toggle_unit_item.id() {
                    self.use_bits = !self.use_bits;
                } else if event.id == tray.quit_item.id() {
                    ctx.send_viewport_cmd(egui::ViewportCommand::Close);
                }${
                  config.enableAutostart
                    ? ` else if event.id == tray.autostart_item.id() {
                    let next = tray.autostart_item.is_checked();
                    let _ = autostart::set_enabled(next);
                }`
                    : ''
                }
            }

            while let Ok(tray_event) = TrayIconEvent::receiver().try_recv() {
                if let TrayIconEvent::DoubleClick { .. } = tray_event {
                    self.window_visible = !self.window_visible;
                    ctx.send_viewport_cmd(egui::ViewportCommand::Visible(self.window_visible));
                }
            }
        }
    }`
        : ''
    }
}

impl eframe::App for SpeedMeterApp {
    fn clear_color(&self, _visuals: &egui::Visuals) -> [f32; 4] {
        [0.0, 0.0, 0.0, 0.0]
    }

    fn ui(&mut self, ui: &mut egui::Ui, _frame: &mut eframe::Frame) {
        self.update_metrics();
        ${config.mode === 'tray_hybrid' ? 'self.handle_tray_events(ui.ctx());' : ''}
        ui.ctx().request_repaint_after(Duration::from_millis(${Math.min(config.refreshMs, 500)}));

        let card_frame = egui::Frame::new()
            .fill(egui::Color32::from_rgba_unmultiplied(${fillRgba}))
            .stroke(egui::Stroke::new(
                1.0,
                egui::Color32::from_rgba_unmultiplied(${strokeRgba}),
            ))
            .corner_radius(egui::CornerRadius::same(${config.cornerRadius}))
            .inner_margin(egui::Margin::symmetric(12, 8));

        egui::CentralPanel::default()
            .frame(egui::Frame::NONE)
            .show(ui, |ui| {
                card_frame.show(ui, |ui| {
                    let drag_resp = ui.interact(
                        ui.available_rect_before_wrap(),
                        ui.make_persistent_id("drag_overlay"),
                        egui::Sense::drag(),
                    );
                    if drag_resp.drag_started_by(egui::PointerButton::Primary) {
                        ui.ctx().send_viewport_cmd(egui::ViewportCommand::StartDrag);
                    }

                    ui.horizontal(|ui| {
                        ui.vertical(|ui| {
                            let down_text = format!("↓ {}", format_speed(self.down_bps, self.use_bits));
                            let up_text = format!("↑ {}", format_speed(self.up_bps, self.use_bits));

                            ui.label(
                                egui::RichText::new(down_text)
                                    .monospace()
                                    .size(14.0)
                                    .color(egui::Color32::from_rgb(${downRgb})),
                            );
                            ui.label(
                                egui::RichText::new(up_text)
                                    .monospace()
                                    .size(14.0)
                                    .color(egui::Color32::from_rgb(${upRgb})),
                            );
                        });

                        ui.with_layout(egui::Layout::right_to_left(egui::Align::Center), |ui| {
                            ${
                              config.mode === 'tray_hybrid'
                                ? `if ui.small_button("—").on_hover_text("Thu gọn xuống khay hệ thống").clicked() {
                                self.window_visible = false;
                                ui.ctx().send_viewport_cmd(egui::ViewportCommand::Visible(false));
                            }`
                                : `if ui.small_button("×").on_hover_text("Thoát").clicked() {
                                ui.ctx().send_viewport_cmd(egui::ViewportCommand::Close);
                            }`
                            }

                            let unit_label = if self.use_bits { "b" } else { "B" };
                            if ui
                                .small_button(unit_label)
                                .on_hover_text("Đổi Bytes/s và bits/s")
                                .clicked()
                            {
                                self.use_bits = !self.use_bits;
                            }
                        });
                    });
                    ${
                      config.showSessionTotal
                        ? `
                    ui.add_space(2.0);
                    ui.label(
                        egui::RichText::new(format!(
                            "Phiên: ↓ {} · ↑ {}",
                            format_total(self.session_rx),
                            format_total(self.session_tx)
                        ))
                        .monospace()
                        .size(10.5)
                        .color(egui::Color32::from_rgb(${mutedRgb})),
                    );`
                        : ''
                    }
                    ${
                      config.showSystemMetrics
                        ? `
                    let cpu = self.system.global_cpu_usage();
                    let ram_pct = if self.system.total_memory() > 0 {
                        (self.system.used_memory() as f64 / self.system.total_memory() as f64) * 100.0
                    } else {
                        0.0
                    };
                    ui.label(
                        egui::RichText::new(format!("CPU {cpu:>4.1}% · RAM {ram_pct:>4.1}%"))
                            .monospace()
                            .size(10.5)
                            .color(egui::Color32::from_rgb(${mutedRgb})),
                    );`
                        : ''
                    }
                });
            });
    }
}

fn format_speed(bytes_per_sec: f64, use_bits: bool) -> String {
    let (val, units) = if use_bits {
        (bytes_per_sec * 8.0, ["bps ", "Kbps", "Mbps", "Gbps"])
    } else {
        (bytes_per_sec, ["B/s ", "KB/s", "MB/s", "GB/s"])
    };

    let mut v = val.max(0.0);
    let mut idx = 0;
    while v >= 1024.0 && idx < units.len() - 1 {
        v /= 1024.0;
        idx += 1;
    }

    if idx == 0 {
        format!("{:>6.0} {}", v, units[idx])
    } else {
        format!("{:>6.1} {}", v, units[idx])
    }
}
${
  config.showSessionTotal
    ? `
fn format_total(bytes: u64) -> String {
    let units = ["B", "KB", "MB", "GB", "TB"];
    let mut v = bytes as f64;
    let mut idx = 0;
    while v >= 1024.0 && idx < units.len() - 1 {
        v /= 1024.0;
        idx += 1;
    }
    if idx <= 1 {
        format!("{:.0} {}", v, units[idx])
    } else {
        format!("{:.2} {}", v, units[idx])
    }
}`
    : ''
}
`;
}

function generateReadme(config: RustAppConfig): string {
  return `# ${config.appName}

Ứng dụng đo tốc độ mạng thời gian thực cho Windows 10/11 viết bằng Rust.

## Cấu hình đã chọn
- Chế độ: ${config.mode === 'tray_hybrid' ? 'Cửa sổ nổi + System Tray' : 'Cửa sổ nổi độc lập'}
- API mạng: ${config.backend === 'win32_api' ? 'Win32 IP Helper (GetIfTable2)' : 'sysinfo crate'}
- Chu kỳ cập nhật: ${config.refreshMs} ms
- Đơn vị mặc định: ${config.unit === 'bits' ? 'bits/s (Mbps)' : 'Bytes/s (MB/s)'}

## Hướng dẫn build file .exe trên Windows

1. Cài đặt Rust (chọn MSVC toolchain khi cài): https://rustup.rs
2. Cập nhật phiên bản Rust mới nhất:
   \`\`\`powershell
   rustup update
   \`\`\`
3. Biên dịch bản tối ưu dung lượng:
   \`\`\`powershell
   cargo build --release
   \`\`\`
4. File thực thi nằm tại:
   \`\`\`
   target\\release\\${config.appName}.exe
   \`\`\`
`;
}

export function generateRustProject(config: RustAppConfig): GeneratedFile[] {
  const files: GeneratedFile[] = [
    {
      path: 'Cargo.toml',
      language: 'toml',
      description: 'Khai báo dependencies và tối ưu hóa kích thước file .exe',
      content: generateCargoToml(config),
    },
    {
      path: 'src/main.rs',
      language: 'rust',
      description: 'Cửa sổ nổi không viền eframe/egui, vòng lặp đo tốc độ và UI',
      content: generateMainRs(config),
    },
    {
      path: 'src/network.rs',
      language: 'rust',
      description:
        config.backend === 'win32_api'
          ? 'Đọc lưu lượng mạng trực tiếp qua Win32 GetIfTable2'
          : 'Đọc lưu lượng mạng đa card thông qua crate sysinfo',
      content: generateNetworkRs(config),
    },
  ];

  if (config.mode === 'tray_hybrid') {
    files.push({
      path: 'src/tray.rs',
      language: 'rust',
      description: 'Khay hệ thống Windows (tray-icon) và menu chuột phải (muda)',
      content: generateTrayRs(config),
    });
  }

  if (config.enableAutostart) {
    files.push({
      path: 'src/autostart.rs',
      language: 'rust',
      description: 'Đăng ký tự khởi động cùng Windows qua HKCU Registry',
      content: generateAutostartRs(config),
    });
  }

  files.push({
    path: 'README.md',
    language: 'markdown',
    description: 'Hướng dẫn cài đặt Rust và biên dịch file thực thi Windows',
    content: generateReadme(config),
  });

  return files;
}
