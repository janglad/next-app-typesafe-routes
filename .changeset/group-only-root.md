---
"next-app-typesafe-routes": patch
---

Fix `href` and `hrefSafe` returning an empty pathname instead of `/` for pages whose paths consist entirely of route groups.
