//! One app at a time. macOS does this by itself; Windows and Linux start a second app, which would run every backend a
//! second time and, on Windows, leave the first window hidden in the tray. The first app listens on this computer only
//! and keeps its port and a word that nobody else knows in the data folder. A second one says the word and ends, and
//! the first one shows its window.

use std::hash::{BuildHasher, Hasher};
use std::io::{BufRead, BufReader, Read, Write};
use std::net::{Ipv4Addr, SocketAddr, TcpListener, TcpStream};
use std::path::Path;
use std::time::Duration;

use serde::{Deserialize, Serialize};

const FILE: &str = "instance.json";
const WAIT: Duration = Duration::from_secs(1);
const YES: &str = "shown";

#[derive(Serialize, Deserialize)]
struct First {
    port: u16,
    word: String,
}

/// A word that cannot be guessed. The hasher's keys come from the system's random numbers.
fn new_word() -> String {
    (0..4)
        .map(|_| {
            let hasher = std::collections::hash_map::RandomState::new().build_hasher();
            format!("{:016x}", hasher.finish())
        })
        .collect()
}

/// One line of at most `max` bytes, without its end.
fn line(stream: &TcpStream, max: u64) -> Option<String> {
    let mut text = String::new();
    BufReader::new(stream.take(max)).read_line(&mut text).ok()?;
    Some(text.trim_end().to_string())
}

/// Asks the first app to show its window. False when there is none, also when an old file is left of one that crashed.
fn first_answers(dir: &Path) -> bool {
    let ask = || -> Option<bool> {
        let text = crate::files::read_text_limited(&dir.join(FILE), 1024).ok()?;
        let first: First = serde_json::from_str(&text).ok()?;
        let address = SocketAddr::from((Ipv4Addr::LOCALHOST, first.port));
        let mut stream = TcpStream::connect_timeout(&address, WAIT).ok()?;
        stream.set_read_timeout(Some(WAIT)).ok()?;
        writeln!(stream, "{}", first.word).ok()?;
        Some(line(&stream, 64)? == YES)
    };
    ask().unwrap_or(false)
}

/// True when this is the first app. Then `show` runs each time another one starts. False when another app runs already
/// and has shown its window. Without a port or a folder to write to, the app starts anyway.
pub fn is_first(dir: &Path, show: impl Fn() + Send + 'static) -> bool {
    if first_answers(dir) {
        return false;
    }
    let Ok(listener) = TcpListener::bind((Ipv4Addr::LOCALHOST, 0)) else {
        return true;
    };
    let Ok(address) = listener.local_addr() else {
        return true;
    };
    let word = new_word();
    let first = First {
        port: address.port(),
        word: word.clone(),
    };
    let _ = std::fs::create_dir_all(dir);
    if let Ok(text) = serde_json::to_string(&first) {
        let _ = crate::files::safe_write(&dir.join(FILE), text.as_bytes());
    }
    std::thread::spawn(move || {
        for mut stream in listener.incoming().flatten() {
            if stream.set_read_timeout(Some(WAIT)).is_ok()
                && line(&stream, 256).is_some_and(|said| said == word)
            {
                show();
                let _ = writeln!(stream, "{YES}");
            }
        }
    });
    true
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::sync::atomic::{AtomicUsize, Ordering};
    use std::sync::Arc;
    use tempfile::tempdir;

    fn counted(dir: &Path) -> (bool, Arc<AtomicUsize>) {
        let shown = Arc::new(AtomicUsize::new(0));
        let count = Arc::clone(&shown);
        let first = is_first(dir, move || {
            count.fetch_add(1, Ordering::SeqCst);
        });
        (first, shown)
    }

    #[test]
    fn a_second_app_shows_the_first_one_and_ends() {
        let dir = tempdir().unwrap();
        let data = dir.path().join("new");
        let (first, shown) = counted(&data);
        assert!(first);
        assert_eq!(shown.load(Ordering::SeqCst), 0);
        assert!(!counted(&data).0);
        assert_eq!(shown.load(Ordering::SeqCst), 1);
    }

    #[test]
    fn a_file_of_an_app_that_is_gone_does_not_stop_a_start() {
        let dir = tempdir().unwrap();
        // A port that was free a moment ago: nothing listens on it now.
        let port = TcpListener::bind((Ipv4Addr::LOCALHOST, 0))
            .unwrap()
            .local_addr()
            .unwrap()
            .port();
        std::fs::write(
            dir.path().join(FILE),
            format!(r#"{{"port":{port},"word":"old"}}"#),
        )
        .unwrap();
        assert!(counted(dir.path()).0);
        std::fs::write(dir.path().join(FILE), "not json").unwrap();
        assert!(counted(dir.path()).0);
    }

    #[test]
    fn a_wrong_word_shows_nothing() {
        let dir = tempdir().unwrap();
        let (_, shown) = counted(dir.path());
        let text = std::fs::read_to_string(dir.path().join(FILE)).unwrap();
        let first: First = serde_json::from_str(&text).unwrap();
        assert_eq!(first.word.len(), 64);
        let mut stream = TcpStream::connect((Ipv4Addr::LOCALHOST, first.port)).unwrap();
        writeln!(stream, "guess").unwrap();
        assert_ne!(line(&stream, 64).as_deref(), Some(YES));
        assert_eq!(shown.load(Ordering::SeqCst), 0);
    }
}
