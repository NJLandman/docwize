// DocWize desktop shell, written for DocWize by NJ Landman (MIT).
//
// What it does, in order:
//   1. Shows the NJ Landman splash.
//   2. Checks that DocWize's fixed local port is free. The port never changes,
//      because the screens keep saved signatures, settings and open files in
//      browser storage, and that storage belongs to one exact address.
//   3. Makes a fresh secret for this session and starts the bundled Java
//      server on 127.0.0.1 only, with that secret.
//   4. When the server says it is ready, opens the screens with the secret.
//   5. On exit, stops the server and empties DocWize's temp folder.
//
// The screens get no access to the shell at all (no Tauri commands), and the
// window refuses to leave 127.0.0.1, so DocWize cannot open outside pages.

#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use std::fs;
use std::io;
use std::net::TcpListener;
use std::path::{Path, PathBuf};
use std::process::{Child, Command, Stdio};
use std::sync::Mutex;
use std::thread;
use std::time::{Duration, Instant};

use tauri::{Manager, RunEvent, Url, WebviewUrl, WebviewWindow, WebviewWindowBuilder};

/// DocWize's fixed local port. Change it only together with a data move,
/// because browser storage is tied to http://127.0.0.1:<port>.
const DEFAULT_PORT: u16 = 47816;
const START_TIMEOUT: Duration = Duration::from_secs(120);

struct Server(Mutex<Option<Child>>);

#[cfg(windows)]
#[allow(dead_code)] // held only so Windows keeps the job open until DocWize exits
struct KillOnClose(windows_sys::Win32::Foundation::HANDLE);
#[cfg(windows)]
unsafe impl Send for KillOnClose {}
#[cfg(windows)]
unsafe impl Sync for KillOnClose {}

fn port() -> u16 {
    std::env::var("DOCWIZE_PORT")
        .ok()
        .and_then(|p| p.parse().ok())
        .unwrap_or(DEFAULT_PORT)
}

/// %LOCALAPPDATA%\DocWize on Windows; ~/.local/share/DocWize elsewhere.
fn data_dir() -> PathBuf {
    if let Ok(dir) = std::env::var("DOCWIZE_DATA_DIR") {
        return PathBuf::from(dir);
    }
    #[cfg(windows)]
    {
        if let Ok(local) = std::env::var("LOCALAPPDATA") {
            return PathBuf::from(local).join("DocWize");
        }
    }
    let base = std::env::var("XDG_DATA_HOME")
        .map(PathBuf::from)
        .unwrap_or_else(|_| {
            PathBuf::from(std::env::var("HOME").unwrap_or_else(|_| ".".into()))
                .join(".local/share")
        });
    base.join("DocWize")
}

fn install_dir() -> PathBuf {
    std::env::current_exe()
        .ok()
        .and_then(|p| p.parent().map(Path::to_path_buf))
        .unwrap_or_else(|| PathBuf::from("."))
}

fn java_path() -> PathBuf {
    if let Ok(p) = std::env::var("DOCWIZE_JAVA") {
        return PathBuf::from(p);
    }
    let exe = if cfg!(windows) { "javaw.exe" } else { "java" };
    install_dir().join("runtime").join("bin").join(exe)
}

fn jar_path() -> PathBuf {
    if let Ok(p) = std::env::var("DOCWIZE_JAR") {
        return PathBuf::from(p);
    }
    install_dir().join("server").join("docwize.jar")
}

fn new_secret() -> Result<String, String> {
    let mut bytes = [0u8; 32];
    getrandom::fill(&mut bytes).map_err(|e| format!("could not make a session secret: {e}"))?;
    Ok(bytes.iter().map(|b| format!("{b:02x}")).collect())
}

fn empty_dir(dir: &Path) {
    let _ = fs::remove_dir_all(dir);
    let _ = fs::create_dir_all(dir);
}

fn port_is_free(port: u16) -> bool {
    TcpListener::bind(("127.0.0.1", port)).is_ok()
}

fn start_server(port: u16, secret: &str, data: &Path) -> io::Result<Child> {
    let temp = data.join("temp");
    let logs = data.join("logs");
    empty_dir(&temp);
    fs::create_dir_all(&logs)?;
    let port_file = data.join("server.port");
    let _ = fs::remove_file(&port_file);
    let log = fs::File::create(logs.join("server.log"))?;

    let mut cmd = Command::new(java_path());
    cmd.current_dir(data)
        .arg("-Xmx2g")
        .arg(format!("-Djava.io.tmpdir={}", temp.display()))
        .arg("-Dfile.encoding=UTF-8")
        .arg("-jar")
        .arg(jar_path())
        .env("DOCWIZE_PORT", port.to_string())
        .env("DOCWIZE_SESSION_TOKEN", secret)
        .env("DOCWIZE_PORT_FILE", &port_file)
        .stdin(Stdio::null())
        .stdout(log.try_clone()?)
        .stderr(log);

    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        const CREATE_NO_WINDOW: u32 = 0x0800_0000;
        cmd.creation_flags(CREATE_NO_WINDOW);
    }
    cmd.spawn()
}

/// On Windows, put the server in a job that Windows ends when DocWize closes,
/// even if DocWize crashes, so no Java process is ever left behind.
#[cfg(windows)]
fn tie_to_shell(child: &Child) -> Option<KillOnClose> {
    use std::os::windows::io::AsRawHandle;
    use windows_sys::Win32::System::JobObjects::*;
    unsafe {
        let job = CreateJobObjectW(std::ptr::null(), std::ptr::null());
        if job.is_null() {
            return None;
        }
        let mut info: JOBOBJECT_EXTENDED_LIMIT_INFORMATION = std::mem::zeroed();
        info.BasicLimitInformation.LimitFlags = JOB_OBJECT_LIMIT_KILL_ON_JOB_CLOSE;
        SetInformationJobObject(
            job,
            JobObjectExtendedLimitInformation,
            &info as *const _ as *const _,
            std::mem::size_of::<JOBOBJECT_EXTENDED_LIMIT_INFORMATION>() as u32,
        );
        AssignProcessToJobObject(job, child.as_raw_handle() as _);
        Some(KillOnClose(job))
    }
}

fn wait_until_ready(child: &mut Child, port: u16, data: &Path) -> Result<(), String> {
    let port_file = data.join("server.port");
    let started = Instant::now();
    loop {
        if let Ok(Some(status)) = child.try_wait() {
            return Err(format!(
                "The DocWize engine stopped while starting ({status}). Details are in {}.",
                data.join("logs").join("server.log").display()
            ));
        }
        if let Ok(text) = fs::read_to_string(&port_file) {
            if text.trim() == port.to_string() {
                return Ok(());
            }
        }
        if started.elapsed() > START_TIMEOUT {
            return Err("The DocWize engine took too long to start. Please close DocWize and try again.".into());
        }
        thread::sleep(Duration::from_millis(200));
    }
}

fn show_error(window: &WebviewWindow, text: &str) {
    let quoted = format!("{text:?}"); // a valid JavaScript string literal
    let _ = window.eval(&format!("window.docwizeError && window.docwizeError({quoted})"));
}

/// Only our own pages: the splash inside the shell and the screens on 127.0.0.1.
fn allowed(url: &Url, port: u16) -> bool {
    match url.scheme() {
        "tauri" | "blob" | "data" | "about" => true,
        "http" | "https" => {
            let host = url.host_str().unwrap_or("");
            (host == "tauri.localhost")
                || (url.scheme() == "http" && host == "127.0.0.1" && url.port() == Some(port))
        }
        _ => false,
    }
}

fn main() {
    let port = port();
    let data = data_dir();
    let _ = fs::create_dir_all(&data);

    let app = tauri::Builder::default()
        .plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| {
            if let Some(w) = app.get_webview_window("main") {
                let _ = w.unminimize();
                let _ = w.set_focus();
            }
        }))
        .manage(Server(Mutex::new(None)))
        .setup(move |app| {
            let window = WebviewWindowBuilder::new(app, "main", WebviewUrl::App("index.html".into()))
                .title("DocWize")
                .inner_size(1280.0, 820.0)
                .min_inner_size(900.0, 600.0)
                .center()
                .on_navigation(move |url| allowed(url, port))
                .build()?;

            let handle = app.handle().clone();
            let data = data.clone();
            thread::spawn(move || {
                let fail = |text: &str| show_error(&window, text);
                if !port_is_free(port) {
                    fail(&format!(
                        "DocWize needs local port {port}, but another program is using it. \
                         Close that program (or restart the computer) and open DocWize again."
                    ));
                    return;
                }
                let secret = match new_secret() {
                    Ok(s) => s,
                    Err(e) => return fail(&e),
                };
                let mut child = match start_server(port, &secret, &data) {
                    Ok(c) => c,
                    Err(e) => return fail(&format!("DocWize could not start its engine: {e}")),
                };
                #[cfg(windows)]
                {
                    if let Some(job) = tie_to_shell(&child) {
                        handle.manage(job);
                    }
                }
                let ready = wait_until_ready(&mut child, port, &data);
                *handle.state::<Server>().0.lock().unwrap() = Some(child);
                if let Err(e) = ready {
                    return fail(&e);
                }
                let url = format!("http://127.0.0.1:{port}/__docwize/start?t={secret}");
                match Url::parse(&url) {
                    Ok(u) => {
                        if let Err(e) = window.navigate(u) {
                            fail(&format!("DocWize could not open its screens: {e}"));
                        }
                    }
                    Err(e) => fail(&format!("DocWize could not open its screens: {e}")),
                }
            });
            Ok(())
        })
        .build(tauri::generate_context!())
        .expect("DocWize could not start");

    app.run(|handle, event| {
        if let RunEvent::Exit = event {
            if let Some(mut child) = handle.state::<Server>().0.lock().unwrap().take() {
                let _ = child.kill();
                let _ = child.wait();
            }
            empty_dir(&data_dir().join("temp"));
        }
    });
}
