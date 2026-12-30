---
"next-app-typesafe-routes": patch
---

Require params for every possible path when calling `href` or `hrefSafe` with a union of routes. Narrow the path first to pass only that route's params.
