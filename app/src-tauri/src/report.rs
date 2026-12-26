//! What a problem report needs from this side. Nothing here sends anything: a crash writes a file on this computer,
//! the next start finds it, and the window shows it (`app/src/report`). Only the person opens the page of a new issue.

use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicBool, Ordering};

use serde::{Deserialize, Serialize};
use tauri::{AppHandle, Manager, State};

use crate::files::{self, Res};
use crate::state::AppState;
use crate::sys::{self, Os};

const CRASH_FILE: &str = "crash.json";
/// There while the app runs. When a start finds it, the last run did not end by itself.
const RUNNING_FILE: &str = "running.json";
const MAX_STACK: usize = 20_000;
const MAX_URL: usize = 8_000;

/// Why the last run ended. `crashed` is a panic of this side; without it nobody knows the reason.
#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct LastProblem {
    pub crashed: bool,
    pub version: String,
    pub message: String,
    pub stack: String,
}

#[derive(Debug, Serialize, Deserialize, PartialEq, Eq)]
struct Running {
    version: String,
    /// Which start of the computer it was. The same one again means that the computer was not turned off in between.
    boot: Option<String>,
}

fn read<T: serde::de::DeserializeOwned>(file: &Path) -> Option<T> {
    serde_json::from_str(&files::read_text_limited(file, 256 * 1024).ok()?).ok()
}

fn write<T: Serialize>(file: &Path, value: &T) {
    if let Some(dir) = file.parent() {
        let _ = std::fs::create_dir_all(dir);
    }
    // A report is a help, never a reason to stop: a folder that cannot be written only means no report.
    if let Ok(text) = serde_json::to_string(value) {
        let _ = files::safe_write(file, text.as_bytes());
    }
}

/// Looks at what the last run left, then marks this run as running.
pub fn begin(dir: &Path, version: &str, boot: Option<String>) -> Option<LastProblem> {
    let last: Option<Running> = read(&dir.join(RUNNING_FILE));
    let now = Running {
        version: version.to_string(),
        boot,
    };
    // An installer ends the app to replace it, and a computer that is turned off ends it too. Neither is a fault.
    let ended_badly = last.is_some_and(|last| last == now);
    write(&dir.join(RUNNING_FILE), &now);
    read(&dir.join(CRASH_FILE)).or_else(|| {
        ended_badly.then(|| LastProblem {
            crashed: false,
            version: version.to_string(),
            message: String::new(),
            stack: String::new(),
        })
    })
}

/// The app closes the normal way.
pub fn end(dir: &Path) {
    let _ = std::fs::remove_file(dir.join(RUNNING_FILE));
}

/// Writes a file for every panic, before the app ends.
pub fn keep_panics(dir: PathBuf, version: String) {
    static WRITTEN: AtomicBool = AtomicBool::new(false);
    let before = std::panic::take_hook();
    std::panic::set_hook(Box::new(move |info| {
        // The first panic is the reason; a second one while the app ends is not.
        if !WRITTEN.swap(true, Ordering::SeqCst) {
            let place = info
                .location()
                .map_or_else(String::new, |at| format!(" at {}:{}", at.file(), at.line()));
            let thread = std::thread::current();
            let stack = std::backtrace::Backtrace::force_capture().to_string();
            write(
                &dir.join(CRASH_FILE),
                &LastProblem {
                    crashed: true,
                    version: version.clone(),
                    message: format!("{}{place}", panic_text(info.payload())),
                    stack: format!(
                        "thread {}\n{}",
                        thread.name().unwrap_or("without a name"),
                        stack.chars().take(MAX_STACK).collect::<String>()
                    ),
                },
            );
        }
        before(info);
    }));
}

fn panic_text(payload: &(dyn std::any::Any + Send)) -> String {
    payload
        .downcast_ref::<&str>()
        .map(|text| (*text).to_string())
        .or_else(|| payload.downcast_ref::<String>().cloned())
        .unwrap_or_else(|| "a panic without a text".to_string())
}

/// Starts keeping reports. A development build keeps none: it is stopped all the time, and it shares its folder with
/// the installed app.
pub fn start(app: &AppHandle) {
    if cfg!(debug_assertions) {
        return;
    }
    let Ok(dir) = app.path().app_data_dir() else {
        return;
    };
    let version = app.package_info().version.to_string();
    keep_panics(dir.clone(), version.clone());
    let found = begin(&dir, &version, boot_id());
    app.state::<AppState>().set_last_problem(found);
}

pub fn finish(app: &AppHandle) {
    if cfg!(debug_assertions) {
        return;
    }
    if let Ok(dir) = app.path().app_data_dir() {
        end(&dir);
    }
}

/// A name for this start of the computer. Windows has none to read, and there the app is told when Windows shuts down.
fn boot_id() -> Option<String> {
    match Os::current() {
        Os::Mac => output("sysctl", &["-n", "kern.bootsessionuuid"]),
        Os::Linux => std::fs::read_to_string("/proc/sys/kernel/random/boot_id")
            .ok()
            .map(|id| id.trim().to_string()),
        Os::Windows => None,
    }
}

fn output(program: &str, args: &[&str]) -> Option<String> {
    let mut command = sys::command(program);
    command.args(args);
    crate::login_env::run_with_timeout(command)
        .map(|text| text.trim().to_string())
        .filter(|text| !text.is_empty())
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SystemInfo {
    version: String,
    system: &'static str,
    system_version: String,
    processor: &'static str,
    /// These two are here so that the report can take them out.
    home: Option<String>,
    user: Option<String>,
}

/// `10.0.26100.1` in what `ver` prints: `Microsoft Windows [Version 10.0.26100.1]`. The word is another one in other
/// languages, so only the number counts.
fn windows_version(text: &str) -> Option<String> {
    let inside = text.split_once('[')?.1.split_once(']')?.0;
    inside
        .split_whitespace()
        .last()
        .filter(|word| word.starts_with(|c: char| c.is_ascii_digit()))
        .map(str::to_string)
}

/// `Ubuntu 24.04.1 LTS` in `/etc/os-release`.
fn linux_name(text: &str) -> Option<String> {
    text.lines()
        .find_map(|line| line.strip_prefix("PRETTY_NAME="))
        .map(|name| name.trim_matches('"').to_string())
}

fn system_version() -> String {
    match Os::current() {
        Os::Mac => output("sw_vers", &["-productVersion"]),
        Os::Windows => output("cmd", &["/c", "ver"]).and_then(|text| windows_version(&text)),
        Os::Linux => std::fs::read_to_string("/etc/os-release")
            .ok()
            .and_then(|text| linux_name(&text)),
    }
    .unwrap_or_else(|| "of an unknown version".to_string())
}

#[tauri::command]
pub async fn system_info(app: AppHandle) -> Res<SystemInfo> {
    let version = app.package_info().version.to_string();
    tauri::async_runtime::spawn_blocking(move || {
        let home = sys::home_dir();
        let user = std::env::var(if cfg!(windows) { "USERNAME" } else { "USER" })
            .ok()
            .or_else(|| Some(home.as_ref()?.file_name()?.to_string_lossy().into_owned()));
        SystemInfo {
            version,
            system: match Os::current() {
                Os::Mac => "macOS",
                Os::Windows => "Windows",
                Os::Linux => "Linux",
            },
            system_version: system_version(),
            processor: std::env::consts::ARCH,
            home: home.map(|home| home.to_string_lossy().into_owned()),
            user,
        }
    })
    .await
    .map_err(|_| "The task stopped unexpectedly.".to_string())
}

#[tauri::command]
pub fn last_problem(state: State<'_, AppState>) -> Option<LastProblem> {
    state.last_problem()
}

/// The person read about the last problem, so the next start does not show it again.
#[tauri::command]
pub fn forget_problem(app: AppHandle, state: State<'_, AppState>) {
    state.set_last_problem(None);
    if let Ok(dir) = app.path().app_data_dir() {
        let _ = std::fs::remove_file(dir.join(CRASH_FILE));
    }
}

/// Only the page of a new issue in this project's own repository, and only the letters that an encoded address has.
fn is_issue_url(url: &str) -> bool {
    let start = format!("{}/issues/new?title=", crate::brand::DOCKER_SOURCE_URL);
    url.len() <= MAX_URL
        && url.strip_prefix(&start).is_some_and(|rest| {
            rest.chars()
                .all(|c| c.is_ascii_alphanumeric() || "-_.~!'()*%&=".contains(c))
        })
}

/// Opens the page of a new issue, filled in, in the browser. The person reads it there and sends it, or does not.
#[tauri::command]
pub fn open_issue(url: String) -> Res<()> {
    if is_issue_url(&url) {
        files::open_url(&url)
    } else {
        Err("That is not the page of a new issue.".to_string())
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use tempfile::tempdir;

    fn boot(id: &str) -> Option<String> {
        Some(id.to_string())
    }

    #[test]
    fn a_normal_end_leaves_nothing() {
        let dir = tempdir().unwrap();
        assert_eq!(begin(dir.path(), "1.0.0", boot("a")), None);
        end(dir.path());
        assert_eq!(begin(dir.path(), "1.0.0", boot("a")), None);
    }

    #[test]
    fn a_run_that_did_not_end_is_found_by_the_next_start() {
        let dir = tempdir().unwrap();
        // The folder of a first start is not there yet.
        let data = dir.path().join("new");
        assert_eq!(begin(&data, "1.0.0", None), None);
        let found = begin(&data, "1.0.0", None).unwrap();
        assert!(!found.crashed);
    }

    #[test]
    fn a_computer_that_was_turned_off_or_an_update_is_no_problem() {
        let dir = tempdir().unwrap();
        begin(dir.path(), "1.0.0", boot("a"));
        assert_eq!(begin(dir.path(), "1.0.0", boot("b")), None);
        assert_eq!(begin(dir.path(), "1.1.0", boot("b")), None);
    }

    #[test]
    fn a_panic_writes_a_file_that_the_next_start_reads() {
        let dir = tempdir().unwrap();
        keep_panics(dir.path().to_path_buf(), "1.0.0".to_string());
        let ended = std::thread::Builder::new()
            .name("worker".to_string())
            .spawn(|| panic!("the test of {}", "a panic"))
            .unwrap()
            .join();
        let _ = std::panic::take_hook();
        assert!(ended.is_err());
        let found = begin(dir.path(), "1.0.1", None).unwrap();
        assert!(found.crashed);
        assert_eq!(found.version, "1.0.0");
        assert!(found.message.starts_with("the test of a panic at "));
        assert!(found.message.contains("report.rs:"));
        assert!(found.stack.starts_with("thread worker\n"));
        // It stays until the person has seen it.
        assert!(begin(dir.path(), "1.0.1", None).unwrap().crashed);
    }

    #[test]
    fn reads_the_version_of_windows_and_linux() {
        assert_eq!(
            windows_version("\r\nMicrosoft Windows [Version 10.0.26100.1]\r\n").as_deref(),
            Some("10.0.26100.1")
        );
        assert_eq!(windows_version("nothing"), None);
        assert_eq!(
            linux_name("ID=ubuntu\nPRETTY_NAME=\"Ubuntu 24.04.1 LTS\"\n").as_deref(),
            Some("Ubuntu 24.04.1 LTS")
        );
        assert_ne!(system_version(), "of an unknown version");
    }

    #[test]
    fn opens_only_the_page_of_a_new_issue() {
        let good = format!(
            "{}/issues/new?title=It%20broke&body=a%0Ab",
            crate::brand::DOCKER_SOURCE_URL
        );
        assert!(is_issue_url(&good));
        for bad in [
            "https://example.com/issues/new?title=a".to_string(),
            format!("{}/settings", crate::brand::DOCKER_SOURCE_URL),
            format!("{good} --flag"),
            format!("{good}\""),
            format!("{good}{}", "a".repeat(MAX_URL)),
        ] {
            assert!(!is_issue_url(&bad), "{bad}");
        }
    }
}
