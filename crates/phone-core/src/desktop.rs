//! Password-free desktop integration status; operating-system settings remain authoritative.
use serde::{Deserialize, Serialize};
use ts_rs::TS;

/// Fixed external destinations available from the application's About page.
/// URLs are selected by the desktop shell; callers cannot supply arbitrary URLs.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "camelCase")]
pub enum AboutLink {
    /// Mardu GmbH's company website.
    Company,
    /// Mardu GmbH's legal notice.
    Imprint,
    /// Mardu GmbH's website privacy policy.
    Privacy,
}

/// Native operating-system notification authorization; reading it never prompts.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "camelCase")]
pub enum NotificationPermission {
    /// No notification permission decision has been made; a foreground request may prompt.
    NotDetermined,
    /// The user or operating-system policy disabled notifications; use OS settings to change it.
    Denied,
    /// Notification delivery is authorized, subject to the user's display and Focus settings.
    Authorized,
    /// This platform or launch context cannot deliver native call notifications.
    Unsupported,
}

/// Actual login-start and notification settings returned by the desktop shell.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct DesktopSettings {
    /// Whether the operating system currently starts this installed app at login.
    pub autostart_enabled: bool,
    /// False for development builds and apps outside supported installation locations.
    pub autostart_available: bool,
    /// User preference for a single system notification per incoming call.
    pub notifications_enabled: bool,
    /// Canonical native OS authorization; distinguishes the first request from prior denial.
    /// A read never opens a permission prompt, and denial does not prevent native ringing.
    pub notification_permission: NotificationPermission,
    /// Compatibility projection: true for authorized, false for notDetermined/denied,
    /// and null for unsupported. Use notificationPermission to choose recovery actions.
    pub notifications_granted: Option<bool>,
}

#[cfg(test)]
mod preferences_tests {
    use super::*;

    #[test]
    fn legacy_preferences_default_language_and_serialize_a_required_choice() {
        let mut value = serde_json::to_value(AppPreferences::default()).unwrap();
        value.as_object_mut().unwrap().remove("language");
        let preferences: AppPreferences = serde_json::from_value(value).unwrap();
        assert_eq!(preferences.language, LanguagePreference::System);
        assert_eq!(
            serde_json::to_value(preferences).unwrap()["language"],
            "system"
        );
    }

    #[test]
    fn legacy_window_mode_defaults_to_compact_and_unknown_modes_fail() {
        let mut value = serde_json::to_value(AppPreferences::default()).unwrap();
        assert_eq!(
            value
                .as_object_mut()
                .unwrap()
                .remove("phoneWindow")
                .unwrap(),
            "compact"
        );
        let old: AppPreferences = serde_json::from_value(value.clone()).unwrap();
        assert_eq!(old.phone_window, PhoneWindowMode::Compact);
        value["phoneWindow"] = "wide".into();
        let wide: AppPreferences = serde_json::from_value(value.clone()).unwrap();
        assert_eq!(wide.phone_window, PhoneWindowMode::Wide);
        value["phoneWindow"] = "other".into();
        assert!(serde_json::from_value::<AppPreferences>(value).is_err());
    }

    #[test]
    fn preferences_default_preserves_behavior_and_retention_is_bounded() {
        let defaults = AppPreferences::default();
        assert!(defaults.start_hidden);
        assert!(defaults.show_caller_in_notifications);
        assert!(defaults.contacts.favorites_first);
        assert!(defaults.contacts.show_organization);
        assert!(defaults.history.recording_enabled);
        assert_eq!(defaults.history.retention_days, None);
        for days in [30, 90, 365] {
            assert!(
                HistoryPreferences {
                    retention_days: Some(days),
                    ..Default::default()
                }
                .validate()
                .is_ok()
            );
        }
        for days in [0, 1, 29, 31, 366, u16::MAX] {
            assert_eq!(
                HistoryPreferences {
                    retention_days: Some(days),
                    ..Default::default()
                }
                .validate()
                .unwrap_err()
                .code,
                crate::ErrorCode::InvalidInput
            );
        }
    }
}

/// Preferred phone window size at startup and when applying a new choice.
#[derive(Debug, Default, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "camelCase")]
pub enum PhoneWindowMode {
    /// Small phone with tab navigation.
    #[default]
    Compact,
    /// Phone alongside contacts or history when space permits.
    Wide,
}

/// Local display, login-launch and call-history preferences. Contains no credentials.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct AppPreferences {
    /// Legacy preferences default to the compact phone.
    #[serde(default)]
    #[ts(optional = false)]
    pub phone_window: PhoneWindowMode,
    /// Hide the phone window on login launches only; manual launches remain visible.
    pub start_hidden: bool,
    /// Display-language preference. Omitted legacy input defaults to system; output is required.
    #[serde(default)]
    #[ts(optional = false)]
    pub language: LanguagePreference,
    /// Include caller details in native notifications; false uses anonymous text.
    pub show_caller_in_notifications: bool,
    /// Contact list presentation; does not change contact authorization or records.
    pub contacts: ContactsPreferences,
    /// Local call-history collection and retention.
    pub history: HistoryPreferences,
}
impl Default for AppPreferences {
    fn default() -> Self {
        Self {
            phone_window: PhoneWindowMode::Compact,
            start_hidden: true,
            language: LanguagePreference::System,
            show_caller_in_notifications: true,
            contacts: ContactsPreferences::default(),
            history: HistoryPreferences::default(),
        }
    }
}

impl AppPreferences {
    /// Validate the local number matching and call-history policies.
    pub fn validate(&self) -> Result<(), crate::PhoneError> {
        self.contacts.validate()?;
        self.history.validate()
    }
}

/// Presentation preferences applied to existing contacts and favorites.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct ContactsPreferences {
    /// Sort favorite contacts before other contacts.
    pub favorites_first: bool,
    /// Show organization text alongside contact names.
    pub show_organization: bool,
    /// Match national and international forms for identity display in the selected region.
    /// The legacy field name and true default are retained for stored preferences.
    #[serde(default = "national_matching_default")]
    pub match_german_numbers: bool,
    /// Two-letter uppercase dialing region. Legacy preferences default to DE.
    #[serde(default = "default_number_region")]
    #[ts(optional = false)]
    pub number_region: String,
}
fn national_matching_default() -> bool {
    true
}

fn default_number_region() -> String {
    "DE".into()
}

impl Default for ContactsPreferences {
    fn default() -> Self {
        Self {
            favorites_first: true,
            show_organization: true,
            match_german_numbers: true,
            number_region: default_number_region(),
        }
    }
}

impl ContactsPreferences {
    /// Reject regions without a supported numbering plan.
    pub fn validate(&self) -> Result<(), crate::PhoneError> {
        if self.dialing_region().is_none() {
            return Err(crate::PhoneError::new(
                crate::ErrorCode::InvalidInput,
                "Select a supported country or region for national phone numbers.",
            ));
        }
        Ok(())
    }

    pub(crate) fn dialing_region(&self) -> Option<phonenumber::country::Id> {
        let region = self.number_region.parse().ok()?;
        phonenumber::metadata::DATABASE
            .by_id(self.number_region.as_str())
            .map(|_| region)
    }
}

/// Collection of call metadata only; this does not enable audio recording.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct HistoryPreferences {
    /// Record future calls. Changing this requires an idle phone and preserves existing rows.
    pub recording_enabled: bool,
    /// Completed-call retention by start timestamp: null (unlimited), 30, 90 or 365 days.
    /// In-progress records are always protected. Shortening requires explicit confirmation.
    pub retention_days: Option<u16>,
}
impl Default for HistoryPreferences {
    fn default() -> Self {
        Self {
            recording_enabled: true,
            retention_days: None,
        }
    }
}
impl HistoryPreferences {
    /// Reject unsupported retention intervals with `InvalidInput` before saving or deleting.
    pub fn validate(&self) -> Result<(), crate::PhoneError> {
        if self
            .retention_days
            .is_some_and(|days| !matches!(days, 30 | 90 | 365))
        {
            return Err(crate::PhoneError::new(
                crate::ErrorCode::InvalidInput,
                "History retention must be unlimited, 30, 90 or 365 days.",
            ));
        }
        Ok(())
    }
}

/// Saved language choice; system resolves the ordered OS preferred languages at startup or selection.
#[derive(Debug, Default, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "camelCase")]
pub enum LanguagePreference {
    /// Follow the operating system's preferred language list.
    #[default]
    System,
    /// Always use German.
    De,
    /// Always use English.
    En,
}

/// Resolved language supported by the application catalogs.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "camelCase")]
pub enum AppLocale {
    /// German.
    De,
    /// English, also the fallback for unsupported preferred languages.
    En,
}

/// Password-free localization state shared by both windows and native surfaces.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct LocalizationState {
    /// Persisted choice, defaulting to system for older metadata.
    pub preference: LanguagePreference,
    /// Resolved catalog used by this process.
    pub locale: AppLocale,
    /// Monotonic process-local change revision; unchanged or failed saves do not increment it.
    #[ts(type = "number")]
    pub revision: u64,
}
