import type { StandardSchemaV1 } from "@standard-schema/spec";
import type { LinkProps } from "next/link.js";
import type { redirect, useRouter } from "next/navigation.js";
import { parseAsString, type ParserBuilder } from "nuqs";
import { describe, expectTypeOf, it } from "vitest";
import z from "zod";
import {
  layout,
  page,
  Routes,
  type GetRouteSchema,
  type Href,
} from "./router/client.js";
import type { Href as ServerHref } from "./router/server.js";

const BrandedString = z.string().brand("BrandedString");
// Needed to get __exact__ type match. This is what it turns into due to StandardSchemaV1 I think?
type BrandedString = z.z.core.$ZodBranded<z.ZodString, "BrandedString">;

const routes = page("", {
  children: [
    page("staticNoChildren"),
    page("staticNoChildrenWithPLQuery", {
      query: {
        page: {
          pageParam: parseAsString,
        },
        layout: {
          layoutParam: parseAsString,
        },
      },
    }),
    page("[dynamicNoValidation]"),
    page("[dynamicValidation]", {
      params: BrandedString,
    }),
    page("[...catchAllNoValidation]"),
    page("[...catchAllValidation]", {
      params: BrandedString.array(),
    }),
    page("[[...optionalCatchAllNoValidation]]"),
    page("[[...optionalCatchAllValidation]]", {
      params: BrandedString.array().optional(),
    }),
  ],
});

describe("routes", () => {
  describe("GetRouteSchema", () => {
    it("Should return the correct schema for pages", () => {
      expectTypeOf<GetRouteSchema<"/", typeof routes>>().toEqualTypeOf<{
        type: "page";
        params: Record<string, never>;
        query: {
          page: Record<string, never>;
          layout: Record<string, never>;
        };
      }>();

      expectTypeOf<
        GetRouteSchema<"/staticNoChildren", typeof routes>
      >().toEqualTypeOf<{
        type: "page";
        params: Record<string, never>;
        query: {
          page: Record<string, never>;
          layout: Record<string, never>;
        };
      }>();

      expectTypeOf<
        GetRouteSchema<"/staticNoChildrenWithPLQuery", typeof routes>
      >().toEqualTypeOf<{
        type: "page";
        params: Record<string, never>;
        query: {
          page: {
            readonly pageParam: ParserBuilder<string>;
            readonly layoutParam: ParserBuilder<string>;
          };
          layout: {
            readonly layoutParam: ParserBuilder<string>;
          };
        };
      }>();

      expectTypeOf<
        GetRouteSchema<"/[dynamicNoValidation]", typeof routes>
      >().toEqualTypeOf<{
        type: "page";
        params: {
          readonly dynamicNoValidation: StandardSchemaV1<string>;
        };
        query: {
          page: Record<string, never>;
          layout: Record<string, never>;
        };
      }>();

      expectTypeOf<
        GetRouteSchema<"/[dynamicValidation]", typeof routes>
      >().toEqualTypeOf<{
        type: "page";
        params: {
          readonly dynamicValidation: BrandedString;
        };
        query: {
          page: Record<string, never>;
          layout: Record<string, never>;
        };
      }>();

      expectTypeOf<
        GetRouteSchema<"/[...catchAllNoValidation]", typeof routes>
      >().toEqualTypeOf<{
        type: "page";
        params: {
          readonly catchAllNoValidation: StandardSchemaV1<string[]>;
        };
        query: {
          page: Record<string, never>;
          layout: Record<string, never>;
        };
      }>();

      expectTypeOf<
        GetRouteSchema<"/[...catchAllValidation]", typeof routes>
      >().toEqualTypeOf<{
        type: "page";
        params: {
          readonly catchAllValidation: z.ZodArray<BrandedString>;
        };
        query: {
          page: Record<string, never>;
          layout: Record<string, never>;
        };
      }>();

      expectTypeOf<
        GetRouteSchema<"/[[...optionalCatchAllNoValidation]]", typeof routes>
      >().toEqualTypeOf<{
        type: "page";
        params: {
          readonly optionalCatchAllNoValidation: StandardSchemaV1<
            string[] | undefined
          >;
        };
        query: {
          page: Record<string, never>;
          layout: Record<string, never>;
        };
      }>();

      expectTypeOf<
        GetRouteSchema<"/[[...optionalCatchAllValidation]]", typeof routes>
      >().toEqualTypeOf<{
        type: "page";
        params: {
          readonly optionalCatchAllValidation: z.ZodOptional<
            z.ZodArray<BrandedString>
          >;
        };
        query: {
          page: Record<string, never>;
          layout: Record<string, never>;
        };
      }>();
    });
  });
});

describe("href arguments", () => {
  const router = new Routes(routes);

  it("keeps dynamic params required when query is omitted", () => {
    // @ts-expect-error -- missing dynamic params
    router.href("/[dynamicNoValidation]");
    // @ts-expect-error -- missing catch-all params
    router.hrefSafe("/[...catchAllNoValidation]");
    // @ts-expect-error -- the key is required even when its value can be undefined
    router.href("/[[...optionalCatchAllNoValidation]]");
    // @ts-expect-error -- missing required key
    router.hrefSafe("/[dynamicNoValidation]", {});
    // @ts-expect-error -- wrong param type
    router.href("/[dynamicNoValidation]", { dynamicNoValidation: 1 });
    // @ts-expect-error -- one possible path requires params
    router.href(Math.random() ? "/staticNoChildren" : "/[dynamicNoValidation]");
  });

  it("checks paths, params and query independently", () => {
    // @ts-expect-error -- unknown page
    router.href("/missing");
    // @ts-expect-error -- query keys do not belong in params
    router.href("/staticNoChildrenWithPLQuery", { pageParam: "abc" });
    // @ts-expect-error -- unknown query key
    router.hrefSafe("/staticNoChildrenWithPLQuery", {}, { other: "abc" });
    // @ts-expect-error -- wrong query type
    router.href("/staticNoChildrenWithPLQuery", {}, { pageParam: 123 });
  });

  it("rejects a root layout without a page", () => {
    const layoutRoot = new Routes(layout("", { children: [page("child")] }));
    // @ts-expect-error -- no page at the root
    layoutRoot.href("/");
    // @ts-expect-error -- no page at the root
    layoutRoot.hrefSafe("/");
  });
});

describe("union route params", () => {
  const router = new Routes(
    page("", {
      children: [
        page("users", { children: [page("[userId]")] }),
        page("posts", { children: [page("[postId]")] }),
        page("about"),
      ],
    })
  );

  it("requires params for every possible path until narrowed", () => {
    const path = Math.random() ? "/users/[userId]" : "/posts/[postId]";
    // @ts-expect-error -- both paths require params
    router.href(path);
    // @ts-expect-error -- postId could be required
    router.hrefSafe(path, { userId: "123" }, {});
    // @ts-expect-error -- userId could be required
    router.href(path, { postId: "456" });
    router.href(path, { userId: "123", postId: "456" });
    if (path === "/users/[userId]") {
      router.href(path, { userId: "123" });
    }
  });

  it("requires dynamic params even when another path is static", () => {
    const path = Math.random() ? "/about" : "/users/[userId]";
    // @ts-expect-error -- the users page needs userId
    router.href(path, {});
    router.href(path, { userId: "123" });
  });
});

describe("Href", () => {
  const router = new Routes(routes);

  it("is returned by href and hrefSafe", () => {
    expectTypeOf(router.href("/staticNoChildren")).toEqualTypeOf<Href>();
    const res = router.hrefSafe("/staticNoChildren");
    if (res.ok) {
      expectTypeOf(res.data).toEqualTypeOf<Href>();
    }
    expectTypeOf<ServerHref>().toEqualTypeOf<Href>();
  });

  it("is usable as a string", () => {
    expectTypeOf<Href>().toExtend<string>();
    expectTypeOf<Href>().toExtend<LinkProps["href"]>();
    expectTypeOf<Href>().toExtend<
      Parameters<ReturnType<typeof useRouter>["push"]>[0]
    >();
    expectTypeOf<Href>().toExtend<Parameters<typeof redirect>[0]>();
  });

  it("does not accept other strings", () => {
    expectTypeOf<string>().not.toExtend<Href>();
    expectTypeOf<"/staticNoChildren">().not.toExtend<Href>();
  });
});
