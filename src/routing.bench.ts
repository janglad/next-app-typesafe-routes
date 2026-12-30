import { bench } from "@ark/attest";
import { parseAsString } from "nuqs/server";
import z from "zod";
import {
  layout,
  page,
  Routes,
  type RouteAtPath,
  type GetRouteSchema,
  type LazyAllPaths,
  type RouteType,
  type LayoutSegments,
} from "./router/server.js";
import { routes as largeRoutes } from "../test.js";

bench("simple route config", () => {
  page("", {
    children: [page("staticPage")],
  });
}).types([30, "instantiations"]);

bench("Simple route config with inferred params", () => {
  page("", {
    children: [page("[dynamicPage]")],
  });
}).types([30, "instantiations"]);

bench("Simple route config with query params", () => {
  page("", {
    children: [
      page("staticPage", {
        query: {
          page: {
            pageParam: parseAsString,
          },
          layout: {
            layoutParam: parseAsString,
          },
        },
      }),
    ],
  });
}).types([63, "instantiations"]);

bench("Larger route config", () => {
  page("", {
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
    ],
  });
}).types([184, "instantiations"]);

bench("Route root page", () => {
  new Routes(page("", { children: [page("hi")] })).hrefSafe("/", {}, {});
}).types([1177, "instantiations"]);

const dynamicRouteRouter = new Routes(
  layout("", {
    children: [
      page("staticLayout", {
        children: [
          layout("[noValidationDynamicLayout]", {
            children: [
              page("[noValidationDynamicPage]", {
                children: [
                  page("[toUpperCase]", {
                    params: z.string().transform((val) => val.toUpperCase()),
                  }),
                ],
              }),
            ],
          }),
        ],
      }),
    ],
  })
);
bench("Route nested dynamic page", () => {
  dynamicRouteRouter.hrefSafe(
    "/staticLayout/[noValidationDynamicLayout]/[noValidationDynamicPage]/[toUpperCase]",
    {
      noValidationDynamicLayout: "param1",
      noValidationDynamicPage: "param2",
      toUpperCase: "param3",
    },
    {}
  );
}).types([1442, "instantiations"]);

const deeplyNestedRouter = new Routes(
  layout("", {
    children: [
      page("page"),
      layout("layout", {
        query: {
          layout: {
            layoutParam: parseAsString,
          },
          page: {
            pageParam: parseAsString,
          },
        },
        children: [
          page("level1"),
          layout("level1-layout", {
            children: [
              page("level2"),
              layout("level2-layout", {
                children: [
                  page("level3"),
                  page("[param1]", {
                    children: [
                      page("level4"),
                      layout("[param2]", {
                        children: [
                          page("level5"),
                          page("[param3]", {
                            children: [
                              page("level6"),
                              layout("deeply-nested", {
                                children: [
                                  page("level7"),
                                  page("[param4]", {
                                    children: [
                                      page("level8"),
                                      page("final-page"),
                                    ],
                                  }),
                                ],
                              }),
                            ],
                          }),
                        ],
                      }),
                    ],
                  }),
                  page("parallel-branch", {
                    children: [
                      page("sub1"),
                      page("sub2"),
                      layout("sub-layout", {
                        children: [
                          page("nested1"),
                          page("nested2"),
                          page("[dynamicSub]", {
                            children: [page("deep1"), page("deep2")],
                          }),
                        ],
                      }),
                    ],
                  }),
                ],
              }),
            ],
          }),
        ],
      }),
    ],
  })
);

bench("Route deeply nested page", () => {
  deeplyNestedRouter.hrefSafe(
    "/layout/level1-layout/level2-layout/[param1]/[param2]/[param3]/deeply-nested/[param4]/final-page",
    {
      param1: "param1",
      param2: "param2",
      param3: "param3",
      param4: "param4",
    },
    {}
  );
}).types([2049, "instantiations"]);

const getAllPathsRoutes = page("", {
  children: [
    page("page"),
    layout("layout", {
      children: [page("page")],
    }),
    page("[dynamicPage]", {
      children: [page("page")],
    }),
  ],
});
// bench("Get all paths for router", () => {
//   const val = "" as AllPaths<[typeof getAllPathsRoutes], "page">;
// }).types([131, "instantiations"]);
const getRouteSchemaRoutes = page("", {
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
  ],
});
bench("Get route schema", () => {
  const val = {} as GetRouteSchema<
    "/staticLayout/[noValidationDynamicLayout]/[noValidationDynamicPage]/[toUpperCase]",
    typeof getRouteSchemaRoutes
  >;
}).types([312, "instantiations"]);

bench("Get route", () => {
  const val = {} as RouteAtPath<
    "/staticLayout/[noValidationDynamicLayout]/[noValidationDynamicPage]/[toUpperCase]",
    typeof getRouteSchemaRoutes,
    RouteType
  >;
}).types([252, "instantiations"]);

type test = LayoutSegments<[]>;

bench("Get layout segments", () => {
  const val = {} as LayoutSegments<[typeof getRouteSchemaRoutes]>;
}).types([803, "instantiations"]);

bench("Large layout segments", () => {
  const val = {} as LayoutSegments<[typeof largeRoutes]>;
}).types([71965, "instantiations"]);

const routes = page("", {
  children: [page("staticPage"), page("[dynamicPage]")],
});

const get = <const T extends string>(
  path: LazyAllPaths<[typeof routes], T>
): GetRouteSchema<T, typeof routes> => {
  return {} as any;
};

type Get<T extends string> = LazyAllPaths<[typeof routes], T>;

const hrefRouter = new Routes(
  page("", {
    children: [
      page("users", { children: [page("[userId]")] }),
      page("posts", { children: [page("[postId]")] }),
    ],
  })
);

bench("Static href without arguments", () => {
  hrefRouter.href("/");
}).types([1194, "instantiations"]);

bench("Dynamic href without query", () => {
  hrefRouter.href("/users/[userId]", { userId: "123" });
}).types([1461, "instantiations"]);

bench("Union href with distinct params", () => {
  const path = Math.random() ? "/users/[userId]" : "/posts/[postId]";
  hrefRouter.href(path, { userId: "123", postId: "456" }, {});
}).types([2089, "instantiations"]);
