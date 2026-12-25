use serde::Deserialize;
use std::io::{BufRead, BufReader};
use std::path::{Path, PathBuf};
use std::process::{Child, ChildStdin, Command, Stdio};

#[derive(Deserialize)]
#[serde(tag = "say", rename_all = "camelCase")]
pub enum Said {
    Ready { url: String, place: String, #[serde(rename = "atLogin")] atLogin: bool },
    Solid { boxes: Vec<[f64; 4]>, held: bool },
    Place { place: String },
    Login { on: bool },
    Open { addresses: Vec<String> },
    Quit,
}

#[derive(Deserialize)]
struct Known {
    bun: PathBuf,
    run: PathBuf,
}

pub struct Host {
    child: Child,
    _open: Option<ChildStdin>,
}

fn home() -> Option<PathBuf> {
    std::env::var_os(if cfg!(windows) { "USERPROFILE" } else { "HOME" }).map(PathBuf::from)
}

pub fn logHome() -> Option<PathBuf> {
    std::env::var_os("LOG_HOME").filter(|given| !given.is_empty()).map(PathBuf::from).or_else(|| home().map(|home| home.join(".logCli")))
}

fn known() -> Option<Known> {
    let told = std::fs::read_to_string(logHome()?.join("desktop").join("host.json")).ok()?;
    serde_json::from_str::<Known>(&told).ok().filter(|known| known.bun.is_file() && known.run.is_file())
}

fn usual() -> Option<Known> {
    let bunHome = home()?.join(".bun");
    let bun = bunHome.join("bin").join(if cfg!(windows) { "bun.exe" } else { "bun" });
    let run = bunHome.join("install/global/node_modules/@listeningkit/log/src/desktop/cards/run.ts");
    (bun.is_file() && run.is_file()).then_some(Known { bun, run })
}

fn folderOf(run: &Path) -> Option<&Path> {
    run.ancestors().nth(4)
}

impl Host {
    pub fn start(mut heard: impl FnMut(Said) + Send + 'static, ended: impl FnOnce() + Send + 'static) -> Result<Self, String> {
        let Known { bun, run } = known().or_else(usual).ok_or("logMissing")?;
        let mut command = Command::new(bun);
        command.env("LOG_DESKTOP_OPENS", "1").arg(&run).current_dir(folderOf(&run).ok_or("logMissing")?).stdin(Stdio::piped()).stdout(Stdio::piped()).stderr(troubleFile());
        #[cfg(windows)]
        std::os::windows::process::CommandExt::creation_flags(&mut command, 0x0800_0000);
        let mut child = command.spawn().map_err(|error| format!("logNotStarted {error}"))?;
        let open = child.stdin.take();
        let lines = child.stdout.take().ok_or("logNotStarted")?;
        std::thread::spawn(move || {
            for line in BufReader::new(lines).lines().map_while(Result::ok) {
                if let Ok(said) = serde_json::from_str::<Said>(&line) {
                    heard(said);
                }
            }
            ended();
        });
        Ok(Self { child, _open: open })
    }

    pub fn stop(&mut self) {
        let _ = self.child.kill();
        let _ = self.child.wait();
    }
}

fn troubleFile() -> Stdio {
    logHome()
        .map(|home| home.join("desktop"))
        .filter(|folder| std::fs::create_dir_all(folder).is_ok())
        .and_then(|folder| std::fs::OpenOptions::new().create(true).append(true).open(folder.join("cards.log")).ok())
        .map_or_else(Stdio::null, Stdio::from)
}
