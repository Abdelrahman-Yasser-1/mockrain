//! What differs between macOS, Windows and Linux when the app talks to the system: where the home folder is, how a
//! path is written, how a program is started and how a folder or a web page is opened. The rules are plain functions
//! that take the system as a value, so every system's rule is tested on each of them.

use std::ffi::{OsStr, OsString};
use std::path::{Path, PathBuf};
use std::process::Command;

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Os {
    Mac,
    Windows,
    Linux,
}

impl Os {
    pub const fn current() -> Self {
        if cfg!(target_os = "macos") {
            Self::Mac
        } else if cfg!(windows) {
            Self::Windows
        } else {
            Self::Linux
        }
    }
}

/// The user's home folder: `HOME`, or `USERPROFILE` on Windows, which sets no `HOME`.
pub fn home_dir() -> Option<PathBuf> {
    let name = if cfg!(windows) { "USERPROFILE" } else { "HOME" };
    std::env::var_os(name)
        .filter(|home| !home.is_empty())
        .map(PathBuf::from)
}

/// The real path of something that exists, written the way people and other programs write it. On Windows
/// `canonicalize` answers `\\?\C:\shop`, which Explorer does not open and which nobody wants to read.
pub fn real_path(path: impl AsRef<Path>) -> std::io::Result<PathBuf> {
    let found = std::fs::canonicalize(path)?;
    if cfg!(windows) {
        if let Some(text) = found.to_str() {
            return Ok(PathBuf::from(plain_path(text)));
        }
    }
    Ok(found)
}

/// `\\?\C:\shop` as `C:\shop`. A path that needs the prefix keeps it: one that is too long, or not on a drive.
fn plain_path(text: &str) -> &str {
    const LONGEST: usize = 259;
    match text.strip_prefix(r"\\?\") {
        Some(rest)
            if rest.len() <= LONGEST
                && rest.as_bytes().first().is_some_and(u8::is_ascii_alphabetic)
                && rest[1..].starts_with(r":\") =>
        {
            rest
        }
        _ => text,
    }
}

/// A command for another program. On Windows it opens no black console window. In an AppImage it does not hand on the
/// variables that point into the AppImage, because a browser that reads them loads the wrong libraries and crashes.
pub fn command(program: impl AsRef<OsStr>) -> Command {
    let mut command = Command::new(program);
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        const CREATE_NO_WINDOW: u32 = 0x0800_0000;
        command.creation_flags(CREATE_NO_WINDOW);
    }
    if let Some(appdir) = std::env::var("APPDIR").ok().filter(|dir| !dir.is_empty()) {
        for (name, value) in outside_appimage(std::env::vars_os(), &appdir) {
            match value {
                Some(value) => command.env(name, value),
                None => command.env_remove(name),
            };
        }
    }
    command
}

/// The variables to change for a program outside the AppImage at `appdir`: a list of folders without the ones inside
/// it, or `None` to take the variable away.
fn outside_appimage(
    vars: impl Iterator<Item = (OsString, OsString)>,
    appdir: &str,
) -> Vec<(OsString, Option<String>)> {
    vars.filter_map(|(name, value)| {
        let value = value.to_str()?;
        if !value.contains(appdir) {
            return None;
        }
        let rest: Vec<&str> = value
            .split(':')
            .filter(|part| !part.is_empty() && !part.starts_with(appdir))
            .collect();
        Some((name, (!rest.is_empty()).then(|| rest.join(":"))))
    })
    .collect()
}

/// A program and its arguments, which are already quoted for Windows, where each program reads its own command line.
pub type Opener = (&'static str, Vec<String>);

/// Shows an item in the file manager and never starts it: a file is selected in its folder. Linux has no common way
/// to select a file, so its folder opens.
pub fn reveal_command(os: Os, item: &Path, is_dir: bool) -> Opener {
    let text = item.to_string_lossy();
    match os {
        // `open -R` also only selects a folder whose name ends in `.app`.
        Os::Mac => ("open", vec!["-R".to_string(), text.into_owned()]),
        Os::Windows if is_dir => ("explorer", vec![format!("\"{text}\"")]),
        Os::Windows => ("explorer", vec![format!("/select,\"{text}\"")]),
        Os::Linux => {
            let folder = if is_dir {
                item
            } else {
                item.parent().unwrap_or(item)
            };
            ("xdg-open", vec![folder.to_string_lossy().into_owned()])
        }
    }
}

/// Opens a web address in the browser. Explorer opens the Documents folder for some addresses with a query, so
/// Windows uses the handler that links use.
pub fn url_command(os: Os, url: &str) -> Opener {
    match os {
        Os::Mac => ("open", vec![url.to_string()]),
        Os::Windows => (
            "rundll32",
            vec!["url.dll,FileProtocolHandler".to_string(), url.to_string()],
        ),
        Os::Linux => ("xdg-open", vec![url.to_string()]),
    }
}

/// Starts an opener and does not wait for it.
pub fn open((program, args): Opener) -> Result<(), String> {
    let mut command = command(program);
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        for arg in args {
            command.raw_arg(arg);
        }
    }
    #[cfg(not(windows))]
    command.args(args);
    command
        .spawn()
        .map(|_| ())
        .map_err(|_| "Could not open that.".to_string())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_windows_path_loses_the_prefix_only_when_it_can() {
        assert_eq!(plain_path(r"\\?\C:\work\shop"), r"C:\work\shop");
        assert_eq!(plain_path(r"C:\work\shop"), r"C:\work\shop");
        assert_eq!(plain_path("/work/shop"), "/work/shop");
        for kept in [
            r"\\?\UNC\server\share",
            r"\\?\Volume{1}\x",
            r"\\?\",
            r"\\?\é",
        ] {
            assert_eq!(plain_path(kept), kept);
        }
        let long = format!(r"\\?\C:\{}", "a".repeat(300));
        assert_eq!(plain_path(&long), long);
    }

    #[test]
    fn a_real_path_is_plain_and_still_there() {
        let dir = tempfile::tempdir().unwrap();
        let real = real_path(dir.path()).unwrap();
        assert!(real.is_dir());
        assert!(!real.to_string_lossy().starts_with(r"\\?\"));
        assert!(real_path(dir.path().join("missing")).is_err());
    }

    #[test]
    fn a_file_is_shown_in_its_folder_and_never_opened() {
        let file = Path::new("/shop/.data/db.sqlite");
        assert_eq!(
            reveal_command(Os::Mac, file, false),
            ("open", vec!["-R".into(), "/shop/.data/db.sqlite".into()])
        );
        assert_eq!(
            reveal_command(Os::Linux, file, false),
            ("xdg-open", vec!["/shop/.data".into()])
        );
        assert_eq!(
            reveal_command(Os::Windows, Path::new(r"C:\My shop,1\run.bat"), false),
            ("explorer", vec![r#"/select,"C:\My shop,1\run.bat""#.into()])
        );
    }

    #[test]
    fn a_folder_opens_on_windows_and_linux() {
        assert_eq!(
            reveal_command(Os::Windows, Path::new(r"C:\My shop"), true),
            ("explorer", vec![r#""C:\My shop""#.into()])
        );
        assert_eq!(
            reveal_command(Os::Linux, Path::new("/shop"), true),
            ("xdg-open", vec!["/shop".into()])
        );
    }

    #[test]
    fn a_web_address_with_a_query_reaches_the_browser_whole() {
        let url = "https://example.com/new?title=a%20b&body=c";
        for os in [Os::Mac, Os::Windows, Os::Linux] {
            assert_eq!(url_command(os, url).1.last().map(String::as_str), Some(url));
        }
        assert_eq!(url_command(Os::Windows, url).0, "rundll32");
    }

    #[test]
    fn programs_outside_the_appimage_do_not_get_its_folders() {
        let vars = [
            ("GTK_PATH", "/tmp/.mount_Mock/usr/lib/gtk-3.0"),
            ("XDG_DATA_DIRS", "/tmp/.mount_Mock/usr/share:/usr/share:"),
            ("HOME", "/home/sam"),
        ]
        .map(|(name, value)| (OsString::from(name), OsString::from(value)));
        assert_eq!(
            outside_appimage(vars.into_iter(), "/tmp/.mount_Mock"),
            [
                (OsString::from("GTK_PATH"), None),
                (
                    OsString::from("XDG_DATA_DIRS"),
                    Some("/usr/share".to_string())
                ),
            ]
        );
    }
}
