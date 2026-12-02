# Data Policy — OpenLab 3D

> Drafted by the project team from the actual behaviour of the source code
> (inventory dated 27/11/2026, Round 15). This is NOT legal advice. The
> school / legal counsel must review it before claiming compliance with
> Decree 13/2023/ND-CP or any other regulation.

## 1. Principles

- **Nothing leaves the device by default.** All learning data is stored in
  the student's own browser (localStorage / IndexedDB) and only leaves the
  device when the school has configured an LRS or an LMS (section 3).
- **No accounts, no passwords, no location, no ads, no third-party
  tracking.** No sessionStorage; client-side code does not read or write
  `document.cookie`.
- **Camera off by default, processed fully on-device** (section 4).

## 2. Data stored on the student's device (localStorage / IndexedDB — not sent)

| Data | Storage key | Purpose | Kept until |
|---|---|---|---|
| Interface language | `ol3d_language_v1` | Remember the vi/en choice | Deleted |
| Learner name + email (typed in the xAPI panel) | `ol3d_xapi_actor_v1` | Identify the learner in xAPI statements | Deleted |
| Unsent xAPI queue (max 500, FIFO) | `ol3d_xapi_outbox_v1`, `ol3d_xapi_pending_v1` | Retry when online / LRS configured | Sent or deleted |
| LRS URL entered by the teacher | `ol3d_xapi_lrs_url_v1` | Where to send xAPI | Deleted |
| cmi5 launch configuration | `ol3d_cmi5_config_v1` | Open lessons from the LMS (cmi5) | Deleted |
| LTI session flag (only `{v, expiresAt}`, no personal data) | `ol3d_lti_session_v1` | Keep the "Connected to LMS" badge after reload | Session expiry (4 h) |
| Saved projects / experiments | `openlab_saved_projects_v1` | Save and reopen student work | Deleted |
| 5 most recent equipment search terms | `ol3d_recent_equipment_searches_v1` | Quick-search suggestions | Deleted |
| Real photos uploaded by the teacher (compressed ≤ 200 KB) | `ol3d_custom_real_photos_v1` | Show real photos instead of models | Deleted |
| Measurement font size; guide network / epistemic layer toggles | `ol3d_readout_font_scale_v1`, `openlab_neural_guide_enabled`, `openlab_epistemic_layer_enabled` | Remember display options | Deleted |
| Local 3D library path + sync (across tabs on the same machine via BroadcastChannel) | `ol3d_library_base_path`, `ol3d_library_path_applied_v1`, `ol3d_library_auto_dl`, `ol3d_library_main_pulse_v1`, `ol3d_library_sync_pulse_v1` | Use the downloaded 3D library | Deleted |
| Downloaded 3D library (IndexedDB, not student data) | `OpenLab3D_LibrariesDisk_DB_v1` | Offline use | Deleted |
| Camera consent (only `{v, consentedAt}`, no personal data) | `ol3d_camera_consent_v1` | Remember consent (section 4) | Deleted |
| Teacher disables camera for the class (on the teacher's machine) | `ol3d_teacher_camera_disabled_v1` | Lock the camera for this class | Deleted |

The activity log (LabEventLog: actions, steps passed/failed) lives only in
the working session's memory and is lost when the page closes; it only
becomes xAPI statements when an LRS is configured (section 3).

## 3. Data sent out — only when the school has configured it

- **xAPI → configured LRS** (URL in `ol3d_xapi_lrs_url_v1`): statements
  record the learner's name/email, the experiment, and steps passed/failed.
  **By default there is no LRS** — statements stay in the local queue
  (section 2).
- **Scores → LMS via LTI Advantage** (`POST /api/lti/score`, session check
  `GET /api/lti/session`): only when the student opens the lesson from the
  LMS and the school has provided `client_id`, `deployment_id`, signing
  keys and the score URL.
- **LTI session cookies** (Vercel server, HttpOnly, Secure): `ol3d_lti_session`
  (LTI session, 4 h expiry — contains the user id, name, and email *only if
  the LMS provides it*) and `ol3d_lti_state` (one-time login code, 600 s,
  deleted after use). Students cannot read these cookies from JavaScript.

## 4. Camera (hand tracking)

- **Off by default.** On first enable, the app asks for consent — consent of
  **both the student and a parent / guardian** is required under Decree
  13/2023/ND-CP Article 20 (children's data; biometric data is sensitive).
  Declining keeps the camera off; mouse / touch / keyboard still work.
- **Processed fully on-device:** the MediaPipe model runs in the browser;
  video frames and hand landmarks are **never sent anywhere and never
  stored**. The only network request is a HEAD check for the model file on
  the server (no user data attached).
- **Teachers can disable the camera for the class** (section 5) — the switch
  only takes effect on the teacher's machine (localStorage), it is not a
  server-side policy.

## 5. Student / parent rights and how to delete data

- **View / delete inside the app:** the xAPI panel has a button to delete all
  locally stored xAPI data (outbox, actor, LRS URL); everything else is
  deleted by clearing the site's data in the browser (localStorage +
  IndexedDB for the app's domain).
- **Withdraw camera consent:** switch the camera off; the consent flag
  `ol3d_camera_consent_v1` is deleted with the site data; the next enable
  asks again.
- **Teachers:** the "Environment settings" window has a switch to disable the
  camera for this class; enabling it hides the students' camera button on
  that machine.

## 6. Contact and updates

This policy tracks the actual behaviour of the source code. Whenever a new
storage location or a new outbound channel is added, the project team updates
this document before release. Questions about data: contact the school /
the OpenLab 3D project team.
