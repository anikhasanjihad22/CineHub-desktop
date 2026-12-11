//! Local media proxy (the same idea as Vega Desktop's stream server).
//!
//! A `<video>` element cannot send custom headers, so a direct video file that needs
//! `Referer` / `User-Agent` / `Origin` / `Cookie` would fail to play. The webview registers the
//! stream (URL + headers) here and plays `http://127.0.0.1:<port>/s/<id>` instead; this server
//! forwards the request with the real headers, passes `Range` through (so seeking works) and
//! streams the bytes back unchanged.

use std::collections::HashMap;
use std::hash::{BuildHasher, Hasher};
use std::sync::{Arc, Mutex};

use axum::body::Body;
use axum::extract::{Path, State};
use axum::http::{header, HeaderMap, HeaderName, HeaderValue, Method, StatusCode};
use axum::response::Response;
use axum::routing::any;
use axum::Router;

const MAX_ENTRIES: usize = 256;
const DEFAULT_UA: &str =
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36";

#[derive(Clone)]
struct Entry {
    url: String,
    headers: Vec<(String, String)>,
}

#[derive(Default)]
struct Registry {
    map: Mutex<HashMap<String, Entry>>,
    order: Mutex<Vec<String>>,
}

pub struct StreamProxy {
    port: u16,
    registry: Arc<Registry>,
    client: reqwest::Client,
}

/// Unguessable id for a registered stream (std only: RandomState is seeded from the OS).
fn new_id() -> String {
    let mut out = String::new();
    for _ in 0..2 {
        let mut h = std::collections::hash_map::RandomState::new().build_hasher();
        h.write_u128(std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).map(|d| d.as_nanos()).unwrap_or(0));
        out.push_str(&format!("{:016x}", h.finish()));
    }
    out
}

impl StreamProxy {
    /// Binds 127.0.0.1 on a free port and serves in the background.
    pub fn start() -> Result<Arc<StreamProxy>, String> {
        let listener = std::net::TcpListener::bind("127.0.0.1:0").map_err(|e| e.to_string())?;
        listener.set_nonblocking(true).map_err(|e| e.to_string())?;
        let port = listener.local_addr().map_err(|e| e.to_string())?.port();
        let client = reqwest::Client::builder()
            .redirect(reqwest::redirect::Policy::limited(10))
            .connect_timeout(std::time::Duration::from_secs(15))
            .build()
            .map_err(|e| e.to_string())?;
        let proxy = Arc::new(StreamProxy { port, registry: Arc::new(Registry::default()), client });
        let app = Router::new().route("/s/{id}", any(serve)).with_state(proxy.clone());
        tauri::async_runtime::spawn(async move {
            if let Ok(l) = tokio::net::TcpListener::from_std(listener) {
                let _ = axum::serve(l, app).await;
            }
        });
        Ok(proxy)
    }

    /// Stores a stream and returns the local URL the video element should load.
    pub fn register(&self, url: &str, headers: Vec<(String, String)>) -> Result<String, String> {
        let parsed = reqwest::Url::parse(url).map_err(|e| e.to_string())?;
        if parsed.scheme() != "http" && parsed.scheme() != "https" {
            return Err("Only http(s) streams can be proxied".into());
        }
        let id = new_id();
        let mut map = self.registry.map.lock().unwrap();
        let mut order = self.registry.order.lock().unwrap();
        if order.len() >= MAX_ENTRIES {
            let old = order.remove(0);
            map.remove(&old);
        }
        map.insert(id.clone(), Entry { url: url.to_string(), headers });
        order.push(id.clone());
        Ok(format!("http://127.0.0.1:{}/s/{}", self.port, id))
    }
}

fn cors(mut r: Response) -> Response {
    let h = r.headers_mut();
    h.insert(header::ACCESS_CONTROL_ALLOW_ORIGIN, HeaderValue::from_static("*"));
    h.insert(header::ACCESS_CONTROL_ALLOW_HEADERS, HeaderValue::from_static("Range, Content-Type"));
    h.insert(header::ACCESS_CONTROL_EXPOSE_HEADERS, HeaderValue::from_static("Content-Length, Content-Range, Accept-Ranges, Content-Type"));
    r
}

fn status(code: StatusCode, msg: &str) -> Response {
    cors(Response::builder().status(code).body(Body::from(msg.to_string())).unwrap())
}

async fn serve(State(p): State<Arc<StreamProxy>>, Path(id): Path<String>, method: Method, incoming: HeaderMap) -> Response {
    if method == Method::OPTIONS {
        return status(StatusCode::NO_CONTENT, "");
    }
    if method != Method::GET && method != Method::HEAD {
        return status(StatusCode::METHOD_NOT_ALLOWED, "GET only");
    }
    let Some(entry) = p.registry.map.lock().unwrap().get(&id).cloned() else {
        return status(StatusCode::NOT_FOUND, "Unknown stream");
    };

    let mut req = if method == Method::HEAD { p.client.head(&entry.url) } else { p.client.get(&entry.url) };
    let mut has_ua = false;
    for (k, v) in &entry.headers {
        let (Ok(name), Ok(val)) = (HeaderName::from_bytes(k.as_bytes()), HeaderValue::from_str(v)) else { continue };
        // Range comes from the player, host / length are the proxy's business.
        if name == header::RANGE || name == header::HOST || name == header::CONTENT_LENGTH || name == header::ACCEPT_ENCODING {
            continue;
        }
        if name == header::USER_AGENT { has_ua = true; }
        req = req.header(name, val);
    }
    if !has_ua { req = req.header(header::USER_AGENT, DEFAULT_UA); }
    // Media bytes must pass through untouched (also keeps Content-Length / Range exact).
    req = req.header(header::ACCEPT_ENCODING, "identity");
    if let Some(range) = incoming.get(header::RANGE) { req = req.header(header::RANGE, range); }

    let upstream = match req.send().await {
        Ok(r) => r,
        Err(e) => return status(StatusCode::BAD_GATEWAY, &format!("Upstream error: {e}")),
    };

    let mut builder = Response::builder().status(upstream.status().as_u16());
    for name in [header::CONTENT_TYPE, header::CONTENT_LENGTH, header::CONTENT_RANGE, header::ACCEPT_RANGES, header::LAST_MODIFIED, header::ETAG] {
        if let Some(v) = upstream.headers().get(&name) { builder = builder.header(name, v); }
    }
    let body = if method == Method::HEAD { Body::empty() } else { Body::from_stream(upstream.bytes_stream()) };
    cors(builder.body(body).unwrap_or_else(|_| Response::new(Body::empty())))
}

#[cfg(test)]
mod tests {
    use super::*;
    use tokio::io::{AsyncReadExt, AsyncWriteExt};
    use tokio::net::TcpListener;

    type Seen = Arc<Mutex<Vec<String>>>;

    /// Minimal origin: records every request it receives and serves bytes 0..=99 with Range support.
    async fn origin() -> (u16, Seen) {
        let l = TcpListener::bind("127.0.0.1:0").await.unwrap();
        let port = l.local_addr().unwrap().port();
        let seen: Seen = Arc::new(Mutex::new(Vec::new()));
        let seen_out = seen.clone();
        tokio::spawn(async move {
            loop {
                let Ok((mut s, _)) = l.accept().await else { break };
                let seen = seen.clone();
                tokio::spawn(async move {
                    let mut buf = vec![0u8; 4096];
                    let n = s.read(&mut buf).await.unwrap_or(0);
                    let req = String::from_utf8_lossy(&buf[..n]).to_string();
                    seen.lock().unwrap().push(req.to_ascii_lowercase());
                    let data: Vec<u8> = (0u8..100).collect();
                    let (code, body, extra) = if let Some(r) = req.lines().find(|l| l.to_ascii_lowercase().starts_with("range: bytes=")) {
                        let spec = r.split('=').nth(1).unwrap().trim();
                        let start: usize = spec.split('-').next().unwrap().parse().unwrap_or(0);
                        ("206 Partial Content", data[start..].to_vec(), format!("Content-Range: bytes {}-99/100\r\n", start))
                    } else { ("200 OK", data, String::new()) };
                    let head = format!(
                        "HTTP/1.1 {code}\r\nContent-Type: video/mp4\r\nAccept-Ranges: bytes\r\n{extra}Content-Length: {}\r\nConnection: close\r\n\r\n",
                        body.len()
                    );
                    let _ = s.write_all(head.as_bytes()).await;
                    let _ = s.write_all(&body).await;
                });
            }
        });
        (port, seen_out)
    }

    fn start_for_test() -> Arc<StreamProxy> {
        // tauri::async_runtime needs no setup: it lazily creates its own tokio runtime.
        StreamProxy::start().unwrap()
    }

    #[tokio::test(flavor = "multi_thread")]
    async fn forwards_headers_and_range() {
        let (origin_port, seen) = origin().await;
        let proxy = start_for_test();
        let local = proxy
            .register(
                &format!("http://127.0.0.1:{origin_port}/video.mp4"),
                vec![("Referer".into(), "https://site.example/".into()), ("Cookie".into(), "a=b".into())],
            )
            .unwrap();
        let c = reqwest::Client::new();

        let full = c.get(&local).send().await.unwrap();
        assert_eq!(full.status(), 200);
        assert_eq!(full.headers()["access-control-allow-origin"], "*");
        assert_eq!(full.bytes().await.unwrap().len(), 100);
        {
            let first = seen.lock().unwrap()[0].clone();
            assert!(first.contains("referer: https://site.example/"), "Referer not forwarded: {first}");
            assert!(first.contains("cookie: a=b"), "Cookie not forwarded: {first}");
            assert!(first.contains("user-agent: mozilla"), "default User-Agent missing: {first}");
            assert!(first.contains("accept-encoding: identity"), "media must not be re-encoded: {first}");
        }

        let part = c.get(&local).header("Range", "bytes=40-").send().await.unwrap();
        assert_eq!(part.status(), 206);
        assert_eq!(part.headers()["content-range"], "bytes 40-99/100");
        let b = part.bytes().await.unwrap();
        assert_eq!(b.len(), 60);
        assert_eq!(b[0], 40);
    }

    #[tokio::test(flavor = "multi_thread")]
    async fn unknown_id_and_bad_scheme() {
        let proxy = start_for_test();
        assert!(proxy.register("file:///etc/passwd", vec![]).is_err());
        let r = reqwest::get(format!("http://127.0.0.1:{}/s/nope", proxy.port)).await.unwrap();
        assert_eq!(r.status(), 404);
    }
}
