Simple type safe routing for Next.js app router

## Todo

### Bugs

### Features

`

- [ ] Look into parallel/intercepting routes
- [ ] Think about API of passing info (one big object, optional stuff etc)
- [ ] Fast pass for ZOD? (look into handling it as an optional peer dep)
- [ ] Support symmetric parsing of params

### Testing

- [ ] Runtime performance tests

## Example

![Example](./README-assets//autocomplete.webp)

```tsx
const routes = new Routes(
  page("", {
    children: [
      // Route group - not part of actual URL
      group("(auth)", {
        // Defined with NUQS, will be available to all children of this group
        query: {
          email: parseAsString,
        },
        children: [page("sign-in"), page("sign-up")],
      }),
      layout("orders", {
        // [path] notation is a dynamic route, automatically inferred as string
        children: [page("[orderId]", { children: [page("tracking-details")] })],
      }),
      // Use a page + children when you have both a layout and a page on a route
      page("items", {
        query: {
          // These are only available on the /items page and will not be shared with children
          page: {
            sortOn: parseAsStringEnum(["name", "price"]),
            sortOrder: parseAsStringEnum(["asc", "desc"]),
          },
          // These would be available on /items and all children of /items
          layout: {},
        },
        // dynamic routes can optionally define a StandardSchema
        children: [page("[itemId]", { params: z.uuid() })],
      }),
    ],
  })
);

// Omit trailing empty objects in href and hrefSafe.
routes.href("/(auth)/sign-in");
routes.hrefSafe("/orders/[orderId]", { orderId: "123" });

// Keep the params position when passing a query.
// /sign-in?email=test@test.com (with URI encoding)
routes.href("/(auth)/sign-in", {}, { email: "test@test.com" });

// Type error: not a valid route. Should be /sign-in
routes.href("/(auth)/signIn", {}, { email: "test@test.com" });

// Type error: missing param itemId
routes.href("/items/[itemId]");

// Runtime error: not a valid UUID
routes.href("/items/[itemId]", { itemId: "123" });
// All methods that can throw also have a safe version that returns a Result type
routes.hrefSafe("/items/[itemId]", { itemId: "123" });

export default routes.implementPage("/(auth)/sign-in", async ({ parsed }) => {
  const { query } = await parsed;
  return <div>{query.email}</div>;
});

// Only available in client components
const [query, setQuery] = routes.useLayoutQuery("/(auth)");

const selectedLayoutSegment = routes.useSelectedLayoutSegment("/(auth)");
// "sign-in" | "sign-up"
```

## Href

`href` and `hrefSafe` return an `Href`: a string that is always a path on this site. Use it to only accept checked paths.

```ts
import type { Href } from "next-app-typesafe-routes";

const hardNavigate = (to: Href) => window.location.assign(to);

hardNavigate(routes.href("/(auth)/sign-in"));
// Type error: a plain string could be a URL on another site
hardNavigate("//evil.com");
```

An `Href` works anywhere a `string` does. An empty string is not a valid param: `href` throws and `hrefSafe` returns an error. With Next's `typedRoutes` on, cast it like any other string: `routes.href("/") as Route`.

## Static data

Attach static metadata to a route with `staticData`. Like `query`, it is inherited by children; a child overrides individual keys (setting a key to `undefined` keeps the value of the parent).

```tsx
type Privacy = { private: boolean; reason?: string };

const routes = new Routes(
  page("", {
    children: [
      group("(account)", {
        // Inferred as literals, use `as` to widen the type
        staticData: { private: true } as Privacy,
        children: [
          page("billing"), // inherits private: true
          page("help", { staticData: { private: false } as Privacy }),
          page("orders", {
            // Pass both keys to control what is inherited (`layout` and `page` are reserved)
            staticData: {
              layout: {}, // /orders and all children
              page: { title: "Orders" }, // only /orders
            },
            children: [page("[orderId]")],
          }),
        ],
      }),
    ],
  })
);

routes.getStaticData("/(account)/billing"); // Privacy

// From an actual pathname. Works on the server, client and outside of React.
routes.match("/orders/123");
// { path: "/(account)/orders/[orderId]", staticData: { private: true } }, or null if no page matches

// Only available in client components
const match = routes.useMatch();
```

For example, to not send events from private pages to PostHog:

```ts
posthog.init(key, {
  before_send: (event) => {
    const match = routes.match(window.location.pathname);
    // Treat unknown pages as private
    return !match || match.staticData.private ? null : event;
  },
});
```

`match` uses the pathname as is: it does not know about rewrites, and a `basePath` has to be removed first. Parallel and intercepting routes are not supported.
