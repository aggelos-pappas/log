const allowed: [&str; 3] = ["https", "discord", "tg"];

fn mayOpen(address: &str) -> bool {
    address.split_once(':').is_some_and(|(scheme, _)| allowed.contains(&scheme))
}

pub fn show(addresses: Vec<String>) {
    std::thread::spawn(move || {
        prepare();
        addresses.iter().filter(|address| mayOpen(address)).any(|address| opened(address));
    });
}

#[cfg(windows)]
fn prepare() {
    use windows_sys::Win32::System::Com::{COINIT_APARTMENTTHREADED, COINIT_DISABLE_OLE1DDE, CoInitializeEx};
    use windows_sys::Win32::UI::Input::KeyboardAndMouse::{INPUT, INPUT_MOUSE, SendInput};
    use windows_sys::Win32::UI::WindowsAndMessaging::{ASFW_ANY, AllowSetForegroundWindow};
    unsafe {
        CoInitializeEx(std::ptr::null(), (COINIT_APARTMENTTHREADED | COINIT_DISABLE_OLE1DDE) as u32);
        let still = INPUT { r#type: INPUT_MOUSE, ..std::mem::zeroed() };
        SendInput(1, &still, std::mem::size_of::<INPUT>() as i32);
        AllowSetForegroundWindow(ASFW_ANY);
    }
}

#[cfg(windows)]
fn opened(address: &str) -> bool {
    use windows_sys::Win32::UI::Shell::ShellExecuteW;
    use windows_sys::Win32::UI::WindowsAndMessaging::SW_SHOWNORMAL;
    let wide = |text: &str| text.encode_utf16().chain([0]).collect::<Vec<u16>>();
    let (verb, place) = (wide("open"), wide(address));
    let answer = unsafe { ShellExecuteW(std::ptr::null_mut(), verb.as_ptr(), place.as_ptr(), std::ptr::null(), std::ptr::null(), SW_SHOWNORMAL) };
    answer as isize > 32
}

#[cfg(not(windows))]
fn prepare() {}

#[cfg(not(windows))]
fn opened(address: &str) -> bool {
    let opener = if cfg!(target_os = "macos") { "open" } else { "xdg-open" };
    std::process::Command::new(opener).arg(address).status().is_ok_and(|status| status.success())
}
