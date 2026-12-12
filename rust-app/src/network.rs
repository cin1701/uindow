use std::ptr::null_mut;
use windows::Win32::Foundation::NO_ERROR;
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
    pub fn total_bytes(&mut self) -> (u64, u64) {
        let mut table_ptr: *mut MIB_IF_TABLE2 = null_mut();
        let status = unsafe { GetIfTable2(&mut table_ptr) };
        if status != NO_ERROR || table_ptr.is_null() {
            return (0, 0);
        }

        let mut rx_total = 0u64;
        let mut tx_total = 0u64;

        unsafe {
            let num_entries = (*table_ptr).NumEntries as usize;
            let rows: &[MIB_IF_ROW2] =
                std::slice::from_raw_parts((*table_ptr).Table.as_ptr(), num_entries);

            for row in rows {
                if row.OperStatus != IfOperStatusUp {
                    continue;
                }
                // Bỏ qua Software Loopback (IF_TYPE_SOFTWARE_LOOPBACK = 24)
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

            FreeMibTable(table_ptr as *const _);
        }

        (rx_total, tx_total)
    }
}
