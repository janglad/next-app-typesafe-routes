import { parseAsString } from "nuqs";
import { assert, describe, expect, expectTypeOf, it } from "vitest";
import z from "zod";
import {
  group,
  layout,
  page,
  Routes,
  RoutingNoMatchingRouteError,
  type RoutingNoMatchingRouteErrorType,
} from "./router/server.js";

const routes = page("", {
  children: [
    layout("staticLayout", {
      children: [
        layout("[noValidationDynamicLayout]", {
          children: [
            page("staticPage"),
            page("[noValidationDynamicPage]", {
              children: [
                page("[toUpperCase]", {
                  params: z.string().transform((val) => val.toUpperCase()),
                }),
                page("[uuid]", {
                  params: z.uuid(),
                }),
              ],
            }),
          ],
        }),
      ],
    }),
    page("staticPageAndLayoutQuery", {
      query: {
        layout: {
          layoutParam: parseAsString,
        },
        page: {
          pageParam: parseAsString,
        },
      },
      children: [
        page("[dynamicNoValidation]", {
          query: {
            page: {
              dynamicPagePageParam: parseAsString,
            },
            layout: {
              dynamicLayoutParam: parseAsString,
            },
          },
        }),
      ],
    }),
    page("staticPageWithSharedQuery", {
      query: {
        param1: parseAsString,
      },
      children: [
        page("staticPageWithSharedQueryChild", {
          query: {
            param2: parseAsString,
          },
        }),
      ],
    }),
    group("(group)", {
      query: {
        groupParam: parseAsString,
      },
      children: [
        page("staticPageWithSharedQueryChild"),
        group("(otherGroup)", {
          children: [page("staticPage")],
        }),
      ],
    }),
    page("[...catchAllNoChildren]"),
    page("[[...optionalCatchAllNoChildren]]"),
  ],
});

const router = new Routes(routes);

describe("Router", () => {
  it("Should route the root page correctly", (args) => {
    const res = router.hrefSafe("/", {}, {});
    args.annotate(JSON.stringify(res, null, 2));
    expect(res.data).toEqual("/");
    expect(res.error).toBeUndefined();
    expect(res.data).toHaveExactQueryParams({});
  });
  it("Should route a route ending with a static page correctly", (args) => {
    const res = router.hrefSafe(
      "/staticLayout/[noValidationDynamicLayout]/staticPage",
      {
        noValidationDynamicLayout: "param1",
      },
      {}
    );
    args.annotate(JSON.stringify(res, null, 2));
    expect(res.data).toEqual("/staticLayout/param1/staticPage");
    expect(res.error).toBeUndefined();
    expect(res.data).toHaveExactQueryParams({});
  });
  it("Should route a route ending with a dynamic page correctly", (args) => {
    const res = router.hrefSafe(
      "/staticLayout/[noValidationDynamicLayout]/[noValidationDynamicPage]",
      {
        noValidationDynamicLayout: "param1",
        noValidationDynamicPage: "param2",
      },
      {}
    );
    args.annotate(JSON.stringify(res, null, 2));
    expect(res.data).toEqual("/staticLayout/param1/param2");
    expect(res.error).toBeUndefined();
    expect(res.data).toHaveExactQueryParams({});
  });
  it("Should use a schema for dynamic routes that define one", (args) => {
    const res = router.hrefSafe(
      "/staticLayout/[noValidationDynamicLayout]/[noValidationDynamicPage]/[toUpperCase]",
      {
        noValidationDynamicLayout: "param1",
        noValidationDynamicPage: "param2",
        toUpperCase: "param3",
      },
      {}
    );
    args.annotate(JSON.stringify(res, null, 2));
    expect(res.data).toEqual("/staticLayout/param1/param2/PARAM3");
    expect(res.error).toBeUndefined();
    expect(res.data).toHaveExactQueryParams({});
  });
  it("Should URL encode params correctly", (args) => {
    const res = router.hrefSafe(
      "/staticLayout/[noValidationDynamicLayout]/[noValidationDynamicPage]/[toUpperCase]",
      {
        noValidationDynamicLayout: "param1",
        noValidationDynamicPage: "param2",
        toUpperCase: "param3/param4",
      },
      {}
    );
    args.annotate(JSON.stringify(res, null, 2));
    expect(res.data).toEqual(
      `/staticLayout/param1/param2/${encodeURIComponent("PARAM3/PARAM4")}`
    );
    expect(res.error).toBeUndefined();
    expect(res.data).toHaveExactQueryParams({});
  });
  it("Should return the correct query page params", (args) => {
    const res = router.hrefSafe(
      "/staticPageAndLayoutQuery",
      {},
      {
        layoutParam: "param1",
        pageParam: "param2",
      }
    );
    args.annotate(JSON.stringify(res, null, 2));
    expect(res.data?.startsWith("/staticPageAndLayoutQuery")).toBe(true);
    expect(res.error).toBeUndefined();
    expect(res.data).toHaveExactQueryParams({
      layoutParam: "param1",
      pageParam: "param2",
    });
  });
  it("Should properly merge parent page/layout query params", (args) => {
    const res = router.hrefSafe(
      "/staticPageAndLayoutQuery/[dynamicNoValidation]",
      {
        dynamicNoValidation: "param1",
      },
      {
        layoutParam: "param2",
        // @ts-expect-error -- this should not be accepted
        pageParam: "param3",
        dynamicPagePageParam: "param4",
        dynamicLayoutParam: "param5",
      }
    );
    args.annotate(JSON.stringify(res, null, 2));
    expect(res.error).toBeUndefined();
    expect(res.data?.startsWith("/staticPageAndLayoutQuery/param1")).toBe(true);
    expect(res.data).toHaveExactQueryParams({
      layoutParam: "param2",
      dynamicPagePageParam: "param4",
      dynamicLayoutParam: "param5",
    });
  });
  it("Should not allow routing to layout params", (args) => {
    const res = router.hrefSafe(
      // @ts-expect-error -- this should not be accepted
      "/staticLayout/[noValidationDynamicLayout]",
      {
        noValidationDynamicLayout: "param1",
      },
      {
        layoutParam: "param2",
      }
    );
    args.annotate(JSON.stringify(res, null, 2));
    expect(res.error).toBeDefined();
    expect(res.error?._tag).toEqual("RoutingNoMatchingRouteError");
    expect(res.data).toBeUndefined();
    assert(RoutingNoMatchingRouteError.is(res.error));
    expect(res.error.type).toBe(
      "matchedWrongType" satisfies RoutingNoMatchingRouteErrorType
    );
  });
  it("Should not allow routing to non existing routes", (args) => {
    // @ts-expect-error -- this should not be accepted
    const res = router.hrefSafe("/staticLayout/notARoute", {});
    args.annotate(JSON.stringify(res, null, 2));
    expect(res.error).toBeDefined();
    expect(res.error?._tag).toEqual("RoutingNoMatchingRouteError");
    expect(res.data).toBeUndefined();
  });

  it("Should allow routing to a page with shared query params", (args) => {
    const res = router.hrefSafe(
      "/staticPageWithSharedQuery/staticPageWithSharedQueryChild",
      {},
      { param1: "param1", param2: "param2" }
    );
    args.annotate(JSON.stringify(res, null, 2));
    expect(res.error).toBeUndefined();
    expect(
      res.data?.startsWith(
        "/staticPageWithSharedQuery/staticPageWithSharedQueryChild"
      )
    ).toBe(true);
    expect(res.data).toHaveExactQueryParams({
      param1: "param1",
      param2: "param2",
    });
  });
  it("Should route children of a group correctly", (args) => {
    const res = router.hrefSafe(
      "/(group)/staticPageWithSharedQueryChild",
      {},
      { groupParam: "param1" }
    );
    args.annotate(JSON.stringify(res, null, 2));
    expect(res.data?.startsWith("/staticPageWithSharedQueryChild")).toBe(true);
    expect(res.error).toBeUndefined();
    expect(res.data).toHaveExactQueryParams({
      groupParam: "param1",
    });
  });
  it("Should route children of multiple groups correctly", (args) => {
    const res = router.hrefSafe(
      "/(group)/(otherGroup)/staticPage",
      {},
      { groupParam: "param1" }
    );
    args.annotate(JSON.stringify(res, null, 2));
    expect(res.data?.startsWith("/staticPage")).toBe(true);
    expect(res.error).toBeUndefined();
    expect(res.data).toHaveExactQueryParams({
      groupParam: "param1",
    });
  });
  it("Should not allow routing to groups", (args) => {
    const res = router.hrefSafe(
      // @ts-expect-error -- this should not be accepted
      "/(group)",
      {},
      { groupParam: "param1" }
    );

    args.annotate(JSON.stringify(res, null, 2));
    expect(res.error).toBeDefined();
    expect(res.error?._tag).toEqual("RoutingNoMatchingRouteError");
    assert(RoutingNoMatchingRouteError.is(res.error));
    expect(res.error.type).toBe(
      "matchedWrongType" satisfies RoutingNoMatchingRouteErrorType
    );
    expect(res.data).toBeUndefined();
  });

  it("Should route catch all params correctly when the last segment is a catch all", (args) => {
    routes.children[4]["~paramSchemaMap"];

    const res = router.hrefSafe(
      "/[...catchAllNoChildren]",
      {
        catchAllNoChildren: ["param1", "param2"],
      },
      {}
    );
    args.annotate(JSON.stringify(res, null, 2));
    expect(res.data).toEqual("/param1/param2");
  });

  it("Should route optional catch all at end of route without param correctly", (args) => {
    const res = router.hrefSafe(
      "/[[...optionalCatchAllNoChildren]]",
      {
        optionalCatchAllNoChildren: undefined,
      },
      {}
    );
    args.annotate(JSON.stringify(res, null, 2));
    expect(res.data).toEqual("/");
  });

  it("Should route optional catch all at end of route with param correctly", (args) => {
    const res = router.hrefSafe(
      "/[[...optionalCatchAllNoChildren]]",
      {
        optionalCatchAllNoChildren: ["param1", "param2"],
      },
      {}
    );
  });

  describe("implementPage", () => {
    it("should return a sync function if the implementation is sync", () => {
      const res = router.implementPage(
        "/staticPageAndLayoutQuery",
        () => "Output"
      );
      expect(res).not.toBeInstanceOf(Promise);
      expect(res(emptyPageProps)).toEqual("Output");
    });
    it("should return a async function if the implementation is async", async () => {
      const res = router.implementPage(
        "/staticPageAndLayoutQuery",
        async () => "Output"
      )(emptyPageProps);
      expect(res).toBeInstanceOf(Promise);
      await expect(res).resolves.toEqual("Output");
    });
    it("should properly parse params", async () => {
      const res = router.implementPage(
        "/staticLayout/[noValidationDynamicLayout]/[noValidationDynamicPage]",
        async ({ parsed }) => {
          const { params } = await parsed;
          return (
            params.noValidationDynamicLayout +
            "-" +
            params.noValidationDynamicPage
          );
        }
      )({
        params: Promise.resolve({
          noValidationDynamicLayout: "param1",
          noValidationDynamicPage: "param2",
        }),
        searchParams: Promise.resolve({}),
      });
      await expect(res).resolves.toEqual("param1-param2");
    });
    it("Should properly parse query params", async () => {
      const res = router.implementPage(
        "/staticPageAndLayoutQuery",
        async ({ parsed }) => {
          const { query } = await parsed;
          return `${query.layoutParam}-${query.pageParam}`;
        }
      )({
        params: Promise.resolve({}),
        searchParams: Promise.resolve({
          layoutParam: "param1",
          pageParam: "param2",
        }),
      });
      await expect(res).resolves.toEqual("param1-param2");
    });
  });
  describe("implementLayout", () => {
    it("should return a sync function if the implementation is sync", () => {
      const res = router.implementLayout(
        "/staticPageAndLayoutQuery",
        () => "Output"
      );
      expect(res).not.toBeInstanceOf(Promise);
      expect(res(emptyLayoutProps)).toEqual("Output");
    });
    it("should return a async function if the implementation is async", async () => {
      const res = router.implementLayout(
        "/staticPageAndLayoutQuery",
        async () => "Output"
      )(emptyLayoutProps);
      expect(res).toBeInstanceOf(Promise);
      await expect(res).resolves.toEqual("Output");
    });
    it("should properly parse params", async () => {
      const res = router.implementLayout(
        "/staticLayout/[noValidationDynamicLayout]",
        async ({ parsed }) => {
          const { params } = await parsed;
          return params.noValidationDynamicLayout;
        }
      )({
        params: Promise.resolve({
          noValidationDynamicLayout: "param1",
        }),
        searchParams: Promise.resolve({}),
        children: undefined,
      });
      await expect(res).resolves.toEqual("param1");
    });
    it("Should properly parse query params", async () => {
      const res = router.implementLayout(
        "/staticPageAndLayoutQuery",
        async ({ parsed }) => {
          const { query } = await parsed;
          return `${query.layoutParam}-${
            // @ts-expect-error -- this should not be accepted
            query.pageParam
          }`;
        }
      )({
        params: Promise.resolve({}),
        searchParams: Promise.resolve({
          layoutParam: "param1",
          // Input here is just typed as generic query params input, so this won't error
          pageParam: "param2",
        }),
        children: undefined,
      });
      await expect(res).resolves.toEqual("param1-undefined");
    });
  });
});

const emptyPageProps = {
  searchParams: Promise.resolve({}),
  params: Promise.resolve({}),
};

const emptyLayoutProps = {
  searchParams: Promise.resolve({}),
  params: Promise.resolve({}),
  children: undefined,
};

interface Privacy {
  private: boolean;
  reason?: string;
}

const staticDataRouter = new Routes(
  page("", {
    staticData: { layout: {}, page: { title: "Home" } },
    children: [
      page("about"),
      group("(account)", {
        staticData: { private: true, reason: "account" } as Privacy,
        children: [
          page("billing"),
          page("help", { staticData: { private: false } as Privacy }),
          page("orders", {
            staticData: { layout: { section: "orders" }, page: { title: 1 } },
            children: [
              page("new"),
              page("[orderId]", { children: [page("tracking")] }),
            ],
          }),
        ],
      }),
      layout("docs", {
        staticData: { section: "docs" },
        children: [page("[...slug]"), page("intro")],
      }),
      layout("shop", { children: [page("[[...filters]]")] }),
      layout("only-layout", { children: [page("child")] }),
    ],
  })
);

describe("getStaticData", () => {
  it("Should inherit from parents", () => {
    const data = staticDataRouter.getStaticData("/(account)/billing");
    expect(data).toEqual({ private: true, reason: "account" });
    expectTypeOf(data).toEqualTypeOf<Privacy>();
  });

  it("Should let children override individual keys", () => {
    const data = staticDataRouter.getStaticData("/(account)/help");
    expect(data).toEqual({ private: false, reason: "account" });
    expectTypeOf(data.private).toEqualTypeOf<boolean>();
    expectTypeOf(data.reason).toEqualTypeOf<string | undefined>();
  });

  it("Should replace the type of an overridden key", () => {
    const routes = new Routes(
      page("", {
        staticData: { flag: true },
        children: [page("a", { staticData: { flag: false } })],
      })
    );
    const data = routes.getStaticData("/a");
    expect(data.flag).toBe(false);
    expectTypeOf(data.flag).toEqualTypeOf<false>();
  });

  it("Should merge optional keys up to the nearest required one", () => {
    const routes = new Routes(
      page("", {
        staticData: { key: "a" } as { key: "a" },
        children: [
          page("b", {
            staticData: {} as { key?: "b" },
            children: [
              page("c", {
                staticData: { key: "c" } as { key: "c" },
                children: [page("d", { staticData: {} as { key?: "d" } })],
              }),
            ],
          }),
          page("e", { staticData: {} as { other?: "e" } }),
        ],
      })
    );
    const b = routes.getStaticData("/b");
    expect(b).toEqual({ key: "a" });
    expectTypeOf(b).toEqualTypeOf<{ key: "a" | "b" }>();

    const c = routes.getStaticData("/b/c");
    expect(c).toEqual({ key: "c" });
    expectTypeOf(c).toEqualTypeOf<{ key: "c" }>();

    const d = routes.getStaticData("/b/c/d");
    expect(d).toEqual({ key: "c" });
    expectTypeOf(d).toEqualTypeOf<{ key: "c" | "d" }>();

    // Not set by any parent, so still optional
    const e = routes.getStaticData("/e");
    expect(e).toEqual({ key: "a" });
    expectTypeOf(e).toEqualTypeOf<{ key: "a"; other?: "e" }>();
  });

  it("Should keep keys optional if no parent guarantees them", () => {
    const routes = new Routes(
      page("", {
        staticData: {} as { key?: "a" },
        children: [
          page("b", { staticData: {} as { key?: "b" } }),
          page("c", { staticData: { key: "c" } as { key: "c" } }),
        ],
      })
    );
    expectTypeOf(routes.getStaticData("/b")).toEqualTypeOf<{
      key?: "a" | "b";
    }>();
    expectTypeOf(routes.getStaticData("/c")).toEqualTypeOf<{ key: "c" }>();
  });

  it("Should merge every member of a union", () => {
    const routes = new Routes(
      page("", {
        staticData: { private: true },
        children: [
          page("a", {
            staticData: { private: false } as
              | { private: false }
              | { reason: string },
          }),
        ],
      })
    );
    const data = routes.getStaticData("/a");
    expect(data.private).toBe(false);
    expectTypeOf(data.private).toEqualTypeOf<boolean>();
  });

  it("Should not allow changing the cached data", () => {
    const data = staticDataRouter.getStaticData("/(account)/billing");
    expect(() => {
      data.private = false;
    }).toThrow(TypeError);
  });

  it("Should not override with undefined", () => {
    const routes = new Routes(
      page("", {
        staticData: { private: true } as Privacy,
        children: [
          page("a", {
            staticData: {
              private: undefined,
            } as { private: boolean | undefined },
          }),
        ],
      })
    );
    expect(routes.getStaticData("/a")).toEqual({ private: true });
  });

  it("Should not inherit page data", () => {
    expect(staticDataRouter.getStaticData("/")).toEqual({ title: "Home" });
    expect(staticDataRouter.getStaticData("/about")).toEqual({});
    expect(staticDataRouter.getStaticData("/(account)/orders")).toEqual({
      private: true,
      reason: "account",
      section: "orders",
      title: 1,
    });

    const child = staticDataRouter.getStaticData("/(account)/orders/new");
    expect(child).toEqual({
      private: true,
      reason: "account",
      section: "orders",
    });
    expectTypeOf(child).not.toHaveProperty("title");
    expectTypeOf(child.section).toEqualTypeOf<"orders">();
  });

  it("Should reserve layout and page", () => {
    // @ts-expect-error -- not objects
    page("a", { staticData: { layout: "wide", page: "home" } });
    // @ts-expect-error -- both are required
    page("a", { staticData: { page: { title: "a" } } });
    // @ts-expect-error -- not objects
    layout("a", { staticData: { layout: "wide" }, children: [] });
    // @ts-expect-error -- not objects
    group("(a)", { staticData: { page: "home" }, children: [] });
  });

  it("Should throw for unknown routes", () => {
    expect(() =>
      // @ts-expect-error -- not a route
      staticDataRouter.getStaticData("/nope")
    ).toThrow(RoutingNoMatchingRouteError);
  });
});
