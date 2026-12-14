use std::fs;
use std::path::PathBuf;
use tauri::Manager;

#[tauri::command]
fn save_sprite_adjustments(app: tauri::AppHandle, json_text: String) -> serde_json::Value {
    let parsed: serde_json::Value = match serde_json::from_str(&json_text) {
        Ok(v) => v,
        Err(e) => return serde_json::json!({ "ok": false, "error": e.to_string() }),
    };
    let formatted = match serde_json::to_string_pretty(&parsed) {
        Ok(s) => format!("{}\n", s),
        Err(e) => return serde_json::json!({ "ok": false, "error": e.to_string() }),
    };

    let base_dir = if cfg!(debug_assertions) {
        std::env::current_dir()
            .map(|p| if p.ends_with("src-tauri") { p.parent().unwrap_or(&p).to_path_buf() } else { p })
            .unwrap_or_else(|_| PathBuf::from("."))
    } else {
        app.path().app_data_dir().unwrap_or_else(|_| PathBuf::from("."))
    };

    let data_dir = base_dir.join("data");
    if let Err(e) = fs::create_dir_all(&data_dir) {
        return serde_json::json!({ "ok": false, "error": e.to_string() });
    }
    let target = data_dir.join("sprite-adjustments.json");
    match fs::write(&target, formatted) {
        Ok(_) => serde_json::json!({ "ok": true, "path": target.to_string_lossy() }),
        Err(e) => serde_json::json!({ "ok": false, "error": e.to_string() }),
    }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .setup(|app| {
            // En producción (release/empaquetado) o cuando se pasa -f / --fullscreen (MESO_FULLSCREEN=1):
            // pantalla completa sin bordes. En desarrollo normal: ventana con bordes.
            let force_fullscreen = std::env::var("MESO_FULLSCREEN")
                .map(|v| v == "1" || v.eq_ignore_ascii_case("true"))
                .unwrap_or(false);
            if !cfg!(debug_assertions) || force_fullscreen {
                if let Some(win) = app.get_webview_window("main") {
                    let _ = win.set_decorations(false);
                    let _ = win.set_fullscreen(true);
                }
            }
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![save_sprite_adjustments])
        .run(tauri::generate_context!())
        .expect("error while running MesoBuilder Tauri application");
}
