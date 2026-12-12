#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod autostart;
mod network;
mod tray;

use network::NetworkSampler;
use std::time::{Duration, Instant};
use tray::TrayController;
use tray_icon::menu::MenuEvent;
use winit::application::ApplicationHandler;
use winit::event::WindowEvent;
use winit::event_loop::{ActiveEventLoop, ControlFlow, EventLoop};
use winit::window::WindowId;

fn main() {
    let event_loop = EventLoop::new().expect("Không thể khởi tạo Windows EventLoop");
    let mut app = HeadlessTrayApp::new();
    let _ = event_loop.run_app(&mut app);
}

struct HeadlessTrayApp {
    sampler: NetworkSampler,
    tray: Option<TrayController>,
    last_update: Instant,
    prev_rx: u64,
    prev_tx: u64,
    session_rx: u64,
    session_tx: u64,
    down_bps: f64,
    up_bps: f64,
    use_bits: bool,
}

impl HeadlessTrayApp {
    fn new() -> Self {
        let mut sampler = NetworkSampler::new(true);
        let (rx, tx) = sampler.total_bytes();

        Self {
            sampler,
            tray: None,
            last_update: Instant::now(),
            prev_rx: rx,
            prev_tx: tx,
            session_rx: 0,
            session_tx: 0,
            down_bps: 0.0,
            up_bps: 0.0,
            use_bits: false,
        }
    }

    fn refresh_and_update(&mut self) {
        let elapsed = self.last_update.elapsed().as_secs_f64();
        if elapsed >= 1.0 {
            let (curr_rx, curr_tx) = self.sampler.total_bytes();
            let delta_rx = curr_rx.saturating_sub(self.prev_rx);
            let delta_tx = curr_tx.saturating_sub(self.prev_tx);

            self.down_bps = delta_rx as f64 / elapsed;
            self.up_bps = delta_tx as f64 / elapsed;
            self.session_rx = self.session_rx.saturating_add(delta_rx);
            self.session_tx = self.session_tx.saturating_add(delta_tx);
            self.prev_rx = curr_rx;
            self.prev_tx = curr_tx;
            self.last_update = Instant::now();

            self.push_tray_text();
        }
    }

    fn push_tray_text(&self) {
        if let Some(tray) = &self.tray {
            let d_str = format_speed(self.down_bps, self.use_bits);
            let u_str = format_speed(self.up_bps, self.use_bits);
            let s_str = format!(
                "Phiên: ↓ {} · ↑ {}",
                format_total(self.session_rx),
                format_total(self.session_tx)
            );
            tray.update_status(
                &d_str,
                &u_str,
                &s_str,
                self.down_bps > 10_240.0,
                self.up_bps > 10_240.0,
            );
        }
    }
}

impl ApplicationHandler for HeadlessTrayApp {
    fn resumed(&mut self, _event_loop: &ActiveEventLoop) {
        if self.tray.is_none() {
            self.tray = TrayController::new(autostart::is_enabled()).ok();
            self.push_tray_text();
        }
    }

    fn window_event(&mut self, _event_loop: &ActiveEventLoop, _id: WindowId, _event: WindowEvent) {}

    fn about_to_wait(&mut self, event_loop: &ActiveEventLoop) {
        if let Some(tray) = &self.tray {
            while let Ok(event) = MenuEvent::receiver().try_recv() {
                if event.id == tray.toggle_unit_item.id() {
                    self.use_bits = !self.use_bits;
                    self.push_tray_text();
                } else if event.id == tray.reset_session_item.id() {
                    self.session_rx = 0;
                    self.session_tx = 0;
                    self.push_tray_text();
                } else if event.id == tray.autostart_item.id() {
                    let next = tray.autostart_item.is_checked();
                    let _ = autostart::set_enabled(next);
                } else if event.id == tray.quit_item.id() {
                    event_loop.exit();
                    return;
                }
            }
        }

        self.refresh_and_update();
        let next_wake = Instant::now() + Duration::from_millis(1000);
        event_loop.set_control_flow(ControlFlow::WaitUntil(next_wake));
    }
}

fn format_speed(bytes_per_sec: f64, use_bits: bool) -> String {
    let (val, units) = if use_bits {
        (bytes_per_sec * 8.0, ["bps", "Kbps", "Mbps", "Gbps"])
    } else {
        (bytes_per_sec, ["B/s", "KB/s", "MB/s", "GB/s"])
    };

    let mut v = val.max(0.0);
    let mut idx = 0;
    while v >= 1024.0 && idx < units.len() - 1 {
        v /= 1024.0;
        idx += 1;
    }

    if idx == 0 {
        format!("{v:.0} {}", units[idx])
    } else {
        format!("{v:.1} {}", units[idx])
    }
}

fn format_total(bytes: u64) -> String {
    let units = ["B", "KB", "MB", "GB", "TB"];
    let mut v = bytes as f64;
    let mut idx = 0;
    while v >= 1024.0 && idx < units.len() - 1 {
        v /= 1024.0;
        idx += 1;
    }
    if idx <= 1 {
        format!("{v:.0} {}", units[idx])
    } else {
        format!("{v:.2} {}", units[idx])
    }
}
