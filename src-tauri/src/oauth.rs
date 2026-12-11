//! Tiny one-shot loopback server for "Sign in with Google/Discord/Facebook".
//! The system browser is sent back to http://127.0.0.1:<port>/?code=... ; we
//! read that single request, show a "you can close this tab" page, and hand the
//! full URL to the app. Only std is used (no extra crates).

use std::io::{Read, Write};
use std::net::{TcpListener, TcpStream};
use std::sync::Mutex;
use std::time::{Duration, Instant};

/// Ports that must be in Supabase → Auth → Redirect URLs (http://127.0.0.1:PORT/).
pub const PORTS: [u16; 3] = [53682, 53683, 53684];

#[derive(Default)]
pub struct OAuthState(pub Mutex<Option<TcpListener>>);

pub fn start(state: &OAuthState) -> Result<u16, String> {
    let mut last = String::from("no free port");
    for p in PORTS {
        match TcpListener::bind(("127.0.0.1", p)) {
            Ok(l) => {
                l.set_nonblocking(true).map_err(|e| e.to_string())?;
                *state.0.lock().map_err(|e| e.to_string())? = Some(l);
                return Ok(p);
            }
            Err(e) => last = e.to_string(),
        }
    }
    Err(format!("Could not open a local port for sign-in ({last})"))
}

const PAGE: &str = "<!doctype html><meta charset=utf-8><title>CineHub</title>\
<body style=\"margin:0;height:100vh;display:grid;place-items:center;background:#000;color:#fff;font-family:system-ui,sans-serif;text-align:center\">\
<div><div style=\"font-size:34px;font-weight:900;letter-spacing:6px\">CINE<span style=\"color:#e50914\">HUB</span></div>\
<p style=\"color:#aaa\">You are signed in. You can close this tab and return to the app.</p></div></body>";

fn answer(mut s: TcpStream, ok: bool) {
    let body = if ok { PAGE } else { "" };
    let status = if ok { "200 OK" } else { "404 Not Found" };
    let _ = write!(
        s,
        "HTTP/1.1 {status}\r\nContent-Type: text/html; charset=utf-8\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{body}",
        body.len()
    );
    let _ = s.flush();
}

/// Blocks (max 5 min) until the browser comes back with ?code= / ?error=. Returns the request path+query.
pub fn wait(state: &OAuthState) -> Result<String, String> {
    let listener = state.0.lock().map_err(|e| e.to_string())?.take().ok_or("sign-in was not started")?;
    let deadline = Instant::now() + Duration::from_secs(300);
    while Instant::now() < deadline {
        match listener.accept() {
            Ok((mut stream, _)) => {
                let _ = stream.set_nonblocking(false);
                let _ = stream.set_read_timeout(Some(Duration::from_secs(5)));
                let mut buf = [0u8; 8192];
                let n = stream.read(&mut buf).unwrap_or(0);
                let req = String::from_utf8_lossy(&buf[..n]).to_string();
                let path = req.lines().next().and_then(|l| l.split_whitespace().nth(1)).unwrap_or("/").to_string();
                if path.contains("code=") || path.contains("error") || path.contains("tg_token_hash=") {
                    answer(stream, true);
                    return Ok(path);
                }
                answer(stream, false); // favicon etc.
            }
            Err(ref e) if e.kind() == std::io::ErrorKind::WouldBlock => std::thread::sleep(Duration::from_millis(120)),
            Err(e) => return Err(e.to_string()),
        }
    }
    Err("Sign-in timed out".into())
}

pub fn cancel(state: &OAuthState) {
    if let Ok(mut g) = state.0.lock() {
        *g = None;
    }
}
