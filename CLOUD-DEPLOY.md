# StudyFlow Cloud Sync

The production sync service runs as a single Cloud Run instance and keeps its
SQLite database, authentication secret and Web Push keys in a private Cloud
Storage bucket. Bundled textbooks are deliberately excluded from the server
image and remain inside the full Android APK.

Required Cloud Run configuration:

- project: `study8-503812`
- region: `us-central1`
- service: `studyflow-sync`
- container port: `8080`
- minimum instances: `0`
- maximum instances: `1`
- concurrency: `1`
- unauthenticated HTTPS access: enabled (StudyFlow performs its own auth)
- `STUDY8_GCS_BUCKET`: the private bucket name
- `STUDY8_GOOGLE_CLIENT_ID`: Google Web OAuth client ID

The Cloud Run service account needs `roles/storage.objectAdmin` on only that
bucket. The bucket must not be public.

After deployment, set `VITE_STUDY8_SERVER_URL` in `.env.android` and `.env.play`
to the generated `https://studyflow-sync-….run.app` URL and rebuild the app.
