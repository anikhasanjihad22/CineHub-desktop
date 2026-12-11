mod cast;
mod oauth;
mod stream_proxy;

use tauri::async_runtime::spawn_blocking;

/// Finds TVs / speakers on the local network. Returns [name, controlUrl] pairs.
#[tauri::command]
async fn cast_discover() -> Result<Vec<(String, String)>, String> {
    spawn_blocking(|| cast::discover(3)).await.map_err(|e| e.to_string())?
}

#[tauri::command]
async fn cast_play(control: String, url: String, title: String) -> Result<(), String> {
    spawn_blocking(move || cast::play(&control, &url, &title)).await.map_err(|e| e.to_string())?
}

#[tauri::command]
async fn cast_stop(control: String) -> Result<(), String> {
    spawn_blocking(move || cast::stop(&control)).await.map_err(|e| e.to_string())?
}

#[tauri::command]
async fn cast_pause(control: String) -> Result<(), String> {
    spawn_blocking(move || cast::pause(&control)).await.map_err(|e| e.to_string())?
}

#[tauri::command]
async fn cast_resume(control: String) -> Result<(), String> {
    spawn_blocking(move || cast::resume(&control)).await.map_err(|e| e.to_string())?
}

#[tauri::command]
fn oauth_start(state: tauri::State<'_, oauth::OAuthState>) -> Result<u16, String> {
    oauth::start(&state)
}

#[tauri::command]
async fn oauth_wait(app: tauri::AppHandle) -> Result<String, String> {
    use tauri::Manager;
    spawn_blocking(move || oauth::wait(&app.state::<oauth::OAuthState>())).await.map_err(|e| e.to_string())?
}

#[tauri::command]
fn oauth_cancel(state: tauri::State<'_, oauth::OAuthState>) {
    oauth::cancel(&state)
}

/// Registers a stream (URL + headers) with the local media proxy and returns the URL to play.
/// Used for direct video files that need Referer / User-Agent / Origin / Cookie.
#[tauri::command]
fn stream_register(
    state: tauri::State<'_, std::sync::Arc<stream_proxy::StreamProxy>>,
    url: String,
    headers: std::collections::HashMap<String, String>,
) -> Result<String, String> {
    state.register(&url, headers.into_iter().collect())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        // A second launch just brings the existing window to the front.
        .plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| {
            use tauri::Manager;
            if let Some(w) = app.get_webview_window("main") {
                let _ = w.unminimize();
                let _ = w.show();
                let _ = w.set_focus();
            }
        }))
        // Remembers window size / position between launches.
        .plugin(tauri_plugin_window_state::Builder::default().build())
        .manage(oauth::OAuthState::default())
        .setup(|app| {
            use tauri::Manager;
            app.manage(stream_proxy::StreamProxy::start()?);
            Ok(())
        })
        // Native HTTP: provider sites are called from Rust, so browser CORS and
        // forbidden headers (User-Agent, Referer) do not apply.
        .plugin(tauri_plugin_http::init())
        // Downloads are written to the user's Downloads/CineHub folder.
        .plugin(tauri_plugin_fs::init())
        .plugin(tauri_plugin_opener::init())
        .invoke_handler(tauri::generate_handler![cast_discover, cast_play, cast_stop, cast_pause, cast_resume, oauth_start, oauth_wait, oauth_cancel, stream_register])
        .run(tauri::generate_context!())
        .expect("error while running CineHub");
}
