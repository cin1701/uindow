use std::io;
use winreg::RegKey;
use winreg::enums::{HKEY_CURRENT_USER, KEY_READ, KEY_WRITE};

const RUN_KEY_PATH: &str = r"Software\Microsoft\Windows\CurrentVersion\Run";
const APP_REG_NAME: &str = "net-speed-win";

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
        let quoted = format!("\"{}\"", exe_path.display());
        run_key.set_value(APP_REG_NAME, &quoted)?;
    } else {
        let _ = run_key.delete_value(APP_REG_NAME);
    }

    Ok(())
}
