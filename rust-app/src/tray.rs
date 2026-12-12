use tray_icon::menu::{CheckMenuItem, Menu, MenuItem, PredefinedMenuItem};
use tray_icon::{Icon, TrayIcon, TrayIconBuilder};

pub struct TrayController {
    pub tray: TrayIcon,
    pub status_item: MenuItem,
    pub session_item: MenuItem,
    pub reset_session_item: MenuItem,
    pub toggle_unit_item: MenuItem,
    pub autostart_item: CheckMenuItem,
    pub quit_item: MenuItem,
}

impl TrayController {
    pub fn new(autostart_checked: bool) -> Result<Self, Box<dyn std::error::Error>> {
        let menu = Menu::new();
        let status_item = MenuItem::new("↓ 0 B/s  |  ↑ 0 B/s", false, None);
        let session_item = MenuItem::new("Phiên: ↓ 0 B · ↑ 0 B", false, None);
        let toggle_unit_item = MenuItem::new("Đổi đơn vị (B/s ↔ bps)", true, None);
        let reset_session_item = MenuItem::new("Đặt lại bộ đếm phiên", true, None);
        let autostart_item =
            CheckMenuItem::new("Khởi động cùng Windows", true, autostart_checked, None);
        let quit_item = MenuItem::new("Thoát NetPulse", true, None);

        menu.append(&status_item)?;
        menu.append(&session_item)?;
        menu.append(&PredefinedMenuItem::separator())?;
        menu.append(&toggle_unit_item)?;
        menu.append(&reset_session_item)?;
        menu.append(&autostart_item)?;
        menu.append(&PredefinedMenuItem::separator())?;
        menu.append(&quit_item)?;

        let icon = build_badge_icon(false, false)?;
        let tray = TrayIconBuilder::new()
            .with_menu(Box::new(menu))
            .with_tooltip("NetPulse — Đang đo tốc độ mạng...")
            .with_icon(icon)
            .build()?;

        Ok(Self {
            tray,
            status_item,
            session_item,
            reset_session_item,
            toggle_unit_item,
            autostart_item,
            quit_item,
        })
    }

    pub fn update_status(
        &self,
        down_text: &str,
        up_text: &str,
        session_text: &str,
        down_active: bool,
        up_active: bool,
    ) {
        let tip = format!("↓ {down_text}  |  ↑ {up_text}");
        let _ = self.tray.set_tooltip(Some(&tip));
        self.status_item.set_text(&tip);
        self.session_item.set_text(session_text);
        if let Ok(icon) = build_badge_icon(down_active, up_active) {
            let _ = self.tray.set_icon(Some(icon));
        }
    }
}

/// Tạo icon RGBA 16x16 trực tiếp trong bộ nhớ (không cần file .ico ngoài)
fn build_badge_icon(down_active: bool, up_active: bool) -> Result<Icon, tray_icon::BadIcon> {
    let size = 16usize;
    let mut rgba = vec![0u8; size * size * 4];

    for y in 0..size {
        for x in 0..size {
            let idx = (y * size + x) * 4;
            let is_down_arrow = (x == 4 && (3..=11).contains(&y))
                || (y == 10 && (3..=5).contains(&x))
                || (y == 11 && x == 4);
            let is_up_arrow = (x == 11 && (4..=12).contains(&y))
                || (y == 5 && (10..=12).contains(&x))
                || (y == 4 && x == 11);

            if is_down_arrow {
                rgba[idx..idx + 4].copy_from_slice(if down_active {
                    &[52, 211, 153, 255]
                } else {
                    &[148, 163, 184, 255]
                });
            } else if is_up_arrow {
                rgba[idx..idx + 4].copy_from_slice(if up_active {
                    &[56, 189, 248, 255]
                } else {
                    &[148, 163, 184, 255]
                });
            } else {
                let border = x == 0 || y == 0 || x == size - 1 || y == size - 1;
                if !border {
                    rgba[idx..idx + 4].copy_from_slice(&[24, 28, 36, 235]);
                }
            }
        }
    }

    Icon::from_rgba(rgba, size as u32, size as u32)
}
