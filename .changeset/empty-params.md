---
"next-app-typesafe-routes": patch
---

Fix `href` returning a URL on another site (`//evil.com`) when a param is an empty string. Empty strings in params, including inside catch-alls, now give a `RoutingValidationError`.
