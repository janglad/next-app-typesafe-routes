# next-app-typesafe-routes

## 0.0.12

### Patch Changes

- b7e1545: Fix `href` returning a URL on another site (`//evil.com`) when a param is an empty string. Empty strings in params, including inside catch-alls, now give a `RoutingValidationError`.
- 9df303f: Return the new `Href` type from `href` and `hrefSafe`: a string that is always a path on this site. A plain `string` is not assignable to it.

## 0.0.11

### Patch Changes

- ffadbb2: Fix `href` and `hrefSafe` returning an empty pathname instead of `/` for pages whose paths consist entirely of route groups.
- d4207a9: Allow trailing empty params and query objects to be omitted from `href` and `hrefSafe`.
- fce7636: Require params for every possible path when calling `href` or `hrefSafe` with a union of routes. Narrow the path first to pass only that route's params.

## 0.0.10

### Patch Changes

- aa48dac: Fix `href` not removing groups with characters such as `-` in their name, and removing param values that look like a group
- 34fb5a8: Add `staticData` to attach (inherited) metadata to routes, read it with `getStaticData`. Add `match` and `useMatch` to find the route for an actual pathname

## 0.0.9

### Patch Changes

- 9ff2d83: Fix passing path as parallel route ky in useSelectedLayoutSegments, add (for now untyped) option to pass explicitely

## 0.0.8

### Patch Changes

- 6e9d0c2: Update implementPage/Layout signatures to pass through pending Promises instead of functions to make them compatible with Next cache-components

## 0.0.7

### Patch Changes

- a4b775c: - Rename `Router` to `Routes`
  - Add `useParams`

## 0.0.6

### Patch Changes

- 49f5454: add support for useSelectedLayoutSegment, type perf, loosen peer dep requirements

## 0.0.5

### Patch Changes

- e3a8427: Allow passing options to NUQS. Simplify defining query on non page routes

## 0.0.4

### Patch Changes

- b2892d3: Fix useLayoutQuery not being properly typed

## 0.0.3

### Patch Changes

- e710af3: try to fix build

## 0.0.2

### Patch Changes

- ef8c928: first release?
