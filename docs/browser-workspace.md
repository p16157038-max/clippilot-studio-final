# Browser workspace and built-in example

Reviewed 2026-12-07.

The public GitHub Pages application is a static site. Its recent-project library reads and writes IndexedDB (`clippilot-studio-v2`) in the visiting browser. There is no public project-listing API, account login or project synchronization service in this version.

- A different device or browser profile does not read another profile's IndexedDB records.
- People sharing the same browser profile and website can reopen its saved drafts. This is not account-based isolation or an encrypted vault.
- The fictional drink project is a bundled example. An untouched example is labeled **Built-in example** and is no longer automatically inserted into new visitors' recent-project library. Existing saved entries remain available and labeled.
- Changing an example's content, images, settings or sources makes it a **Local draft**, even if its original ID is retained. No drafts are deleted by this classification.
- The homepage identifies the library as **Projects in this browser** and explains the shared-profile boundary.

Optional local model and rendering services have a separate data flow. When a user requests those operations with a configured service, project data may be submitted to that service; the optional backend is not a multi-user authenticated cloud service. Do not describe all app operations as “data never leaves the browser.”

The render fallback now makes a body-free health request first. It sends no project snapshot when the host returns a static 404, HTML, invalid JSON, an unknown service version or an unready renderer. A ready known renderer is required before the render POST. This prevents a static hosting destination from receiving an unsupported browser's project body merely because export was attempted.

Ten focused tests cover pristine-example classification, preservation of edited examples, five failed health responses with no project POST, a ready health response and cancellation. See [checks](evidence/workspace-privacy/checks.json). Source review also inspected startup, autosave, static deployment and optional backend routes. No live two-profile browser or incognito test was performed, and no account authentication was added.
