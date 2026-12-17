//! Password-free local preferences using the existing session and ordered history worker.
use crate::{desktop::with_session, store};
use phone_core::{AppPreferences, PhoneError, PhoneWindowMode};
use tauri::Manager;

pub(crate) fn load(app: &tauri::AppHandle) -> Result<AppPreferences, PhoneError> {
    store::AccountStore {
        path: store::data_directory(app)?.join("accounts.json"),
    }
    .load()
    .map(|settings| settings.preferences)
}

pub(crate) fn size_phone(app: &tauri::AppHandle, mode: PhoneWindowMode) {
    let (width, height) = match mode {
        PhoneWindowMode::Compact => (340.0, 500.0),
        PhoneWindowMode::Wide => (900.0, 648.0),
    };
    // The preference remains valid if a window manager defers or refuses resizing.
    if let Some(window) = app.get_webview_window("main") {
        let _ = window.set_size(tauri::LogicalSize::new(width, height));
    }
}

// Serialize full preference saves without holding the phone mutex while waiting
// for SQLite. Native callbacks continue to enqueue observations throughout.
static UPDATE: std::sync::Mutex<()> = std::sync::Mutex::new(());

/// Read local preferences; no OS permission request or credential write is made.
#[tauri::command]
pub(crate) async fn get_preferences(app: tauri::AppHandle) -> Result<AppPreferences, PhoneError> {
    tauri::async_runtime::spawn_blocking(move || load(&app))
        .await
        .map_err(|_| store::storage_error())?
}

/// Save the complete required preference object. Confirmation defaults to false.
/// History changes share the ordered lifecycle queue; shortening retention that
/// would remove completed records requires `confirm_history_deletion`.
#[tauri::command]
pub(crate) async fn save_preferences(
    app: tauri::AppHandle,
    preferences: AppPreferences,
    confirm_history_deletion: Option<bool>,
) -> Result<AppPreferences, PhoneError> {
    tauri::async_runtime::spawn_blocking(move || {
        preferences.validate()?;
        let _update = UPDATE.lock().map_err(|_| store::storage_error())?;
        let previous = with_session(&app, |session| Ok(session.preferences()))?;
        let resize = previous.phone_window != preferences.phone_window;
        if previous.history == preferences.history {
            with_session(&app, |session| {
                session.save_preferences(preferences.clone())
            })?;
        } else {
            let persistence_app = app.clone();
            let next = preferences.clone();
            let result = crate::history::configure_preferences(
                &app,
                preferences.history.clone(),
                confirm_history_deletion.unwrap_or(false),
                move || with_session(&persistence_app, |session| session.save_preferences(next)),
            );
            if let Err(error) = result {
                // A SQLite commit may fail after metadata was replaced. Restore the
                // previous metadata in that case; validation/write failures have
                // already kept the prior values and require no extra write.
                with_session(&app, |session| {
                    if session.preferences() == preferences {
                        session.rollback_preferences(&preferences, previous)?;
                    }
                    Ok(())
                })?;
                return Err(error);
            }
        }
        crate::contacts::update_matching(&app, preferences.contacts.clone());
        // Keep localization application ordered with full-object persistence.
        let saved = crate::localization::saved(&app, Ok(preferences))?;
        if resize {
            size_phone(&app, saved.phone_window);
        }
        Ok(saved)
    })
    .await
    .map_err(|_| store::storage_error())?
}
