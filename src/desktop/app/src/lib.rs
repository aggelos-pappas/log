#![allow(non_snake_case, non_upper_case_globals)]

mod host;
mod open;
mod place;

use host::{Host, Said};
use std::sync::Mutex;
use std::sync::atomic::{AtomicBool, AtomicU32, Ordering};
use std::time::{Duration, Instant};
use tauri::{AppHandle, Manager, RunEvent, Url, WebviewUrl, WebviewWindow, WebviewWindowBuilder};
use tauri_plugin_autostart::ManagerExt;
use tauri_plugin_dialog::{DialogExt, MessageDialogKind};

const watchPointer: Duration = Duration::from_millis(24);
const watchScreen: Duration = Duration::from_millis(1500);
const startAgainAfter: Duration = Duration::from_secs(3);
const mostStarts: u32 = 5;
const missingWords: &str = "log isn't set up on this computer yet. Install log, then run: log desktop start";

#[derive(Default)]
struct Cards {
    host: Mutex<Option<Host>>,
    solid: Mutex<Vec<[f64; 4]>>,
    place: Mutex<String>,
    held: AtomicBool,
    leaving: AtomicBool,
    starts: AtomicU32,
}

fn overCard(window: &WebviewWindow, boxes: &[[f64; 4]]) -> bool {
    let (Ok(pointer), Ok(corner), Ok(scale)) = (window.cursor_position(), window.inner_position(), window.scale_factor()) else { return false };
    let (x, y) = ((pointer.x - f64::from(corner.x)) / scale, (pointer.y - f64::from(corner.y)) / scale);
    boxes.iter().any(|[left, top, wide, tall]| x >= *left && y >= *top && x <= left + wide && y <= top + tall)
}

fn watch(app: AppHandle) {
    std::thread::spawn(move || {
        let mut through = true;
        let mut placedAt = Instant::now();
        loop {
            std::thread::sleep(watchPointer);
            let cards = app.state::<Cards>();
            if cards.leaving.load(Ordering::Relaxed) {
                return;
            }
            let Some(window) = app.get_webview_window("cards") else { continue };
            let boxes = cards.solid.lock().map(|boxes| boxes.clone()).unwrap_or_default();
            let clear = !cards.held.load(Ordering::Relaxed) && !overCard(&window, &boxes);
            if clear != through && window.set_ignore_cursor_events(clear).is_ok() {
                through = clear;
            }
            if placedAt.elapsed() >= watchScreen {
                placedAt = Instant::now();
                let place = cards.place.lock().map(|place| place.clone()).unwrap_or_default();
                place::put(&window, &place);
            }
        }
    });
}

fn open(app: &AppHandle, address: &str) -> tauri::Result<()> {
    let url = Url::parse(address).map_err(|_| tauri::Error::WindowNotFound)?;
    if let Some(window) = app.get_webview_window("cards") {
        return window.navigate(url);
    }
    let window = WebviewWindowBuilder::new(app, "cards", WebviewUrl::External(url))
        .title("Log")
        .inner_size(place::cardsRoom.0, place::cardsRoom.1)
        .decorations(false)
        .transparent(true)
        .shadow(false)
        .resizable(false)
        .always_on_top(true)
        .visible_on_all_workspaces(true)
        .skip_taskbar(true)
        .focused(false)
        .focusable(false)
        .accept_first_mouse(true)
        .visible(false)
        .on_navigation(|next| next.scheme() == "http" && next.host_str() == Some("127.0.0.1"));
    #[cfg(windows)]
    let window = match host::logHome() {
        Some(home) => window.data_directory(home.join("desktop").join("view")),
        None => window,
    };
    let window = window.build()?;
    window.set_ignore_cursor_events(true)?;
    let place = app.state::<Cards>().place.lock().map(|place| place.clone()).unwrap_or_default();
    place::put(&window, &place);
    window.show()
}

fn atLogin(app: &AppHandle, on: bool) {
    let login = app.autolaunch();
    if login.is_enabled().is_ok_and(|now| now != on) {
        let _ = if on { login.enable() } else { login.disable() };
    }
}

fn heard(app: &AppHandle, said: Said) {
    let cards = app.state::<Cards>();
    match said {
        Said::Ready { url, place, atLogin: on } => {
            if let Ok(mut held) = cards.place.lock() {
                *held = place;
            }
            cards.starts.store(0, Ordering::Relaxed);
            atLogin(app, on);
            let app = app.clone();
            let _ = app.clone().run_on_main_thread(move || {
                if let Err(error) = open(&app, &url) {
                    eprintln!("cardsWindowFailed {error}");
                    app.exit(1);
                }
            });
        }
        Said::Solid { boxes, held } => {
            if let Ok(mut solid) = cards.solid.lock() {
                *solid = boxes;
            }
            cards.held.store(held, Ordering::Relaxed);
        }
        Said::Place { place } => {
            if let Some(window) = app.get_webview_window("cards") {
                place::put(&window, &place);
            }
            if let Ok(mut held) = cards.place.lock() {
                *held = place;
            }
        }
        Said::Login { on } => atLogin(app, on),
        Said::Open { addresses } => open::show(addresses),
        Said::Quit => app.exit(0),
    }
}

fn startHost(app: &AppHandle) {
    let (hearing, ending) = (app.clone(), app.clone());
    let started = Host::start(move |said| heard(&hearing, said), move || startAgain(&ending));
    match started {
        Ok(host) => {
            if let Ok(mut held) = app.state::<Cards>().host.lock() {
                *held = Some(host);
            }
        }
        Err(error) => {
            eprintln!("{error}");
            let leaving = app.clone();
            app.dialog().message(missingWords).title("Log").kind(MessageDialogKind::Info).show(move |_| leaving.exit(1));
        }
    }
}

fn startAgain(app: &AppHandle) {
    let cards = app.state::<Cards>();
    if cards.leaving.load(Ordering::Relaxed) {
        return;
    }
    if let Ok(mut solid) = cards.solid.lock() {
        solid.clear();
    }
    if cards.starts.fetch_add(1, Ordering::Relaxed) >= mostStarts {
        app.exit(1);
        return;
    }
    std::thread::sleep(startAgainAfter);
    if !cards.leaving.load(Ordering::Relaxed) {
        startHost(app);
    }
}

pub fn run() {
    let built = tauri::Builder::default()
        .plugin(tauri_plugin_single_instance::init(|_, _, _| {}))
        .plugin(tauri_plugin_autostart::Builder::new().build())
        .plugin(tauri_plugin_dialog::init())
        .manage(Cards::default())
        .setup(|app| {
            #[cfg(target_os = "macos")]
            app.set_activation_policy(tauri::ActivationPolicy::Accessory);
            startHost(app.handle());
            watch(app.handle().clone());
            Ok(())
        })
        .build(tauri::generate_context!());
    let app = match built {
        Ok(app) => app,
        Err(error) => {
            eprintln!("desktopNotBuilt {error}");
            std::process::exit(1);
        }
    };
    app.run(|app, event| match event {
        RunEvent::ExitRequested { code: None, api, .. } => api.prevent_exit(),
        RunEvent::Exit => {
            let cards = app.state::<Cards>();
            cards.leaving.store(true, Ordering::Relaxed);
            if let Ok(mut host) = cards.host.lock()
                && let Some(mut host) = host.take()
            {
                host.stop();
            }
        }
        _ => {}
    });
}
