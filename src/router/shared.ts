import type { StandardSchemaV1 } from "@standard-schema/spec";
import type { UseQueryStatesOptions, UseQueryStatesReturn } from "nuqs";
import {
  createLoader,
  createSerializer,
  type inferParserType,
  type Parser,
} from "nuqs/server";
import type { ReactNode } from "react";

export type AnyParamValue = string | string[] | undefined;

export type AnyParamSchema =
  // [param]
  | StandardSchemaV1<string>
  // [...param]
  | StandardSchemaV1<string[]>
  // [[...param]]
  | StandardSchemaV1<string[] | undefined>;

export interface QueryParamParserMap<T> extends Record<string, Parser<T>> {}

export interface QueryParams<
  Layout extends QueryParamParserMap<any> = {},
  Page extends QueryParamParserMap<any> = {}
> {
  readonly layout: Layout;
  readonly page: Page;
}

/** Static data of a single route: `layout` is inherited by its children, `page` is not. */
export interface StaticDataParts<
  Layout extends object = {},
  Page extends object = {}
> {
  readonly layout: Layout;
  readonly page: Page;
}

export type RouteType = "page" | "layout" | "group";
export interface RouteBase {
  readonly type: RouteType;
  readonly path: string;
  readonly params: AnyParamSchema | undefined;
  readonly query: QueryParams | undefined;
  readonly staticData: StaticDataParts;
  readonly children: readonly RouteBase[] | undefined;
  readonly ["~paramSchemaMap"]: Record<string, AnyParamSchema | undefined>;
}

export type GetParamsSchema<Pathname extends string> =
  | (Pathname extends `[${infer Inner}]`
      ? Inner extends `...${string}`
        ? StandardSchemaV1<string[]>
        : Inner extends `[...${string}]`
        ? StandardSchemaV1<string[] | undefined>
        : StandardSchemaV1<string>
      : undefined)
  | undefined;

type MakeQueryParamsReturn<
  T,
  Type extends RouteType
> = T extends QueryParamParserMap<any>
  ? QueryParams<T, Type extends "page" ? T : {}>
  : T;

const makeQueryParams = <
  // const PageParserMap extends QueryParamParserMap<any>,
  // const LayoutParserMap extends QueryParamParserMap<any> = PageParserMap
  const ParserMap extends QueryParamParserMap<any> | QueryParams<any, any>,
  const Type extends RouteType
>(
  parser: ParserMap,
  type: Type
): MakeQueryParamsReturn<ParserMap, Type> => {
  if (
    Object.keys(parser).length === 2 &&
    "layout" in parser &&
    "page" in parser
  ) {
    return parser as any;
  }

  if (type !== "page") {
    return {
      page: {},
      layout: parser,
    } as any;
  }

  return {
    layout: parser,
    page: parser,
  } as any;
};

/** `layout` and `page` are reserved to split static data, see {@link StaticDataParts}. */
type StaticDataInput =
  | undefined
  // `object` as the default `{}` also accepts primitives
  | StaticDataParts<object, object>
  | (object & { readonly layout?: never; readonly page?: never });

type MakeStaticDataReturn<T, Type extends RouteType> = [T] extends [object]
  ? T extends StaticDataParts<infer Layout, infer Page>
    ? StaticDataParts<Layout, Page>
    : StaticDataParts<T, Type extends "page" ? T : {}>
  : StaticDataParts;

const makeStaticData = (
  data: StaticDataInput,
  type: RouteType
): any => {
  if (data === undefined) {
    return { layout: {}, page: {} };
  }
  if ("layout" in data && "page" in data) {
    return data;
  }
  return { layout: data, page: type === "page" ? data : {} };
};

export interface Page<
  in out Pathname extends string,
  in out ParamSchema extends GetParamsSchema<Pathname>,
  in out QueryParamSchema extends QueryParams | undefined,
  in out Children extends readonly RouteBase[] | undefined,
  in out StaticData extends StaticDataParts = StaticDataParts
> extends RouteBase {
  readonly type: "page";
  readonly path: Pathname;
  readonly params: ParamSchema;
  readonly children: Children;
  readonly query: QueryParamSchema;
  readonly staticData: StaticData;
  readonly ["~paramSchemaMap"]: ParamSchemaMap<Pathname, ParamSchema>;
}

export const page = <
  const Pathname extends string,
  const ParamsSchema extends GetParamsSchema<Pathname> | undefined,
  const QueryParamsSchema extends
    | QueryParams
    | QueryParamParserMap<any>
    | undefined = undefined,
  const Children extends readonly RouteBase[] | undefined = undefined,
  const StaticData extends StaticDataInput = undefined
>(
  path: Pathname,
  config: {
    readonly params?: ParamsSchema;
    readonly children?: Children;
    readonly query?: QueryParamsSchema;
    readonly staticData?: StaticData;
  } = {}
): Page<
  Pathname,
  ParamsSchema,
  MakeQueryParamsReturn<QueryParamsSchema, "page">,
  undefined extends Children ? undefined : Children,
  MakeStaticDataReturn<StaticData, "page">
> => ({
  type: "page",
  path: path,
  staticData: makeStaticData(config.staticData, "page"),
  params: config.params as ParamsSchema,
  children: config.children as any,
  query: (config.query
    ? makeQueryParams(config.query, "page")
    : { page: {}, layout: {} }) as MakeQueryParamsReturn<
    QueryParamsSchema,
    "page"
  >,
  ["~paramSchemaMap"]: {} as ParamSchemaMap<Pathname, ParamsSchema>,
});

export interface Layout<
  in out Pathname extends string,
  in out ParamsSchema extends GetParamsSchema<Pathname>,
  in out QueryParamsSchema extends QueryParams | undefined,
  in out Children extends readonly RouteBase[],
  in out StaticData extends StaticDataParts = StaticDataParts
> extends RouteBase {
  readonly type: "layout";
  readonly path: Pathname;
  readonly params: ParamsSchema;
  readonly children: Children;
  readonly query: QueryParamsSchema;
  readonly staticData: StaticData;
  readonly ["~paramSchemaMap"]: ParamSchemaMap<Pathname, ParamsSchema>;
}
export const layout = <
  const Pathname extends string,
  const ParamsSchema extends GetParamsSchema<Pathname>,
  const QueryParamsSchema extends
    | QueryParams
    | QueryParamParserMap<any>
    | undefined = undefined,
  const Children extends readonly RouteBase[] = [],
  const StaticData extends StaticDataInput = undefined
>(
  path: Pathname,
  config: {
    readonly params?: ParamsSchema;
    readonly children: Children;
    readonly query?: QueryParamsSchema;
    readonly staticData?: StaticData;
  }
): Layout<
  Pathname,
  ParamsSchema,
  undefined extends QueryParamsSchema
    ? undefined
    : MakeQueryParamsReturn<QueryParamsSchema, "layout">,
  Children,
  MakeStaticDataReturn<StaticData, "layout">
> => ({
  type: "layout",
  path: path,
  staticData: makeStaticData(config.staticData, "layout"),
  params: config.params as ParamsSchema,
  children: (config.children ?? []) as Children,
  query: (config.query === undefined
    ? undefined
    : makeQueryParams(config.query, "layout")) as any,
  ["~paramSchemaMap"]: {} as ParamSchemaMap<Pathname, ParamsSchema>,
});

export interface Group<
  in out Pathname extends `(${string})`,
  in out Children extends readonly RouteBase[],
  in out QueryParamsSchema extends QueryParams,
  in out StaticData extends StaticDataParts = StaticDataParts
> extends RouteBase {
  readonly type: "group";
  readonly path: Pathname;
  readonly children: Children;
  readonly query: QueryParamsSchema;
  readonly staticData: StaticData;
  readonly params: undefined;
  readonly ["~paramSchemaMap"]: {};
}

export const group = <
  const Pathname extends `(${string})`,
  const Children extends readonly RouteBase[],
  const QueryParamsSchema extends QueryParams | QueryParamParserMap<any> = {
    layout: Record<string, never>;
    page: Record<string, never>;
  },
  const StaticData extends StaticDataInput = undefined
>(
  path: Pathname,
  config: {
    readonly children: Children;
    readonly query?: QueryParamsSchema;
    readonly staticData?: StaticData;
  }
): Group<
  Pathname,
  Children,
  MakeQueryParamsReturn<QueryParamsSchema, "group">,
  MakeStaticDataReturn<StaticData, "group">
> => ({
  type: "group",
  path: path,
  staticData: makeStaticData(config.staticData, "group"),
  children: (config.children ?? []) as Children,
  query: (config.query
    ? makeQueryParams(config.query, "group")
    : { page: {}, layout: {} }) as MakeQueryParamsReturn<
    QueryParamsSchema,
    "group"
  >,
  params: undefined,
  ["~paramSchemaMap"]: {},
});

export type AbsorbUndefined<T, AbsorbWith = never> = T extends undefined
  ? AbsorbWith
  : T;

export type NumberPassThroughNever<T extends readonly unknown[]> = [T] extends [
  never
]
  ? never
  : T[number];

export type LazyAllPaths<
  Route extends [any],
  Path extends string,
  Type extends RouteType = RouteType
> = string extends Path
  ? Path
  : (_GetPath<Path, [{ children: Route }], Type> & string) | "/";

type SegmentFromPath<Route extends RouteBase> =
  Route["params"] extends undefined
    ? Route["path"]
    : // Optional catch all segments are represented as string[] | undefined in params but will simply not be part of the segments array
      AbsorbUndefined<SchemaOutput<Route["params"]>>;

export type LayoutSegments<Routes> = Routes extends readonly unknown[]
  ? Routes[number] extends infer Route
    ? Route extends RouteBase
      ? SegmentFromPath<Route> extends infer RouteSegment
        ? RouteSegment extends readonly string[]
          ? // Catch all segments are always at the end of the path
            RouteSegment
          :
              | [RouteSegment]
              | [RouteSegment, ...LayoutSegments<Route["children"]>]
        : never
      : never
    : never
  : never;

type GetChildrenOfType<
  Route extends [any],
  Type extends RouteType
> = AbsorbUndefined<Route[0]["children"]>[number] & {
  type: Type;
};

type _GetPath<
  Path extends string,
  Route extends [any],
  Type extends RouteType
> = Path extends `${infer First}/${infer Rest}`
  ? `${First}/${_GetPath<
      Rest,
      [AbsorbUndefined<Route[0]["children"]>[number] & { path: First }],
      Type
    >}`
  : Path extends GetChildrenOfType<Route, Type>["path"]
  ? Path
  : Path extends AbsorbUndefined<Route[0]["children"]>[number]["path"]
  ? never
  : AbsorbUndefined<Route[0]["children"]>[number]["path"];

type ParamKey<T extends string> = T extends `[${infer Inner}]`
  ? Inner extends `...${infer ParamName}`
    ? ParamName
    : Inner extends `[...${infer ParamName}]`
    ? ParamName
    : Inner
  : never;

type ParamSchemaMap<RoutePathName extends string, RouteParamSchema> = {
  readonly [K in ParamKey<RoutePathName>]: RouteParamSchema extends undefined
    ? NonNullable<GetParamsSchema<RoutePathName>>
    : RouteParamSchema;
};

export type GetMatchingRoute<
  Pathname extends string,
  Routes extends readonly RouteBase[]
> = Extract<Routes[number], { readonly path: Pathname }>;

type GetPageQueryParamsSchema<T> = T extends QueryParams ? T["page"] : {};
type GetLayoutQueryParamsSchema<T> = T extends QueryParams ? T["layout"] : {};

// TODO: fine better way to solve this
type StrictEmptyObject<T> = keyof T extends never ? Record<string, never> : T;

type ClearTrailingSlash<T extends string> = T extends `${infer Rest}/`
  ? Rest
  : T;

export type GetRouteSchema<
  Path extends string,
  RootRoute extends RouteBase,
  Type extends RouteType = RouteType
> = _GetRouteSchema<ClearTrailingSlash<Path>, [RootRoute], Type>;

type _GetRouteSchema<
  Path extends string,
  Routes extends readonly RouteBase[],
  Type extends RouteType = RouteType,
  Params extends Record<string, StandardSchemaV1<string>> = {},
  PageQueryParamMap = {}
> = Path extends `${infer RoutePathName}/${infer Rest}`
  ? GetMatchingRoute<RoutePathName, Routes> extends {
      children: infer RoutePathChildren extends readonly RouteBase[];
      ["~paramSchemaMap"]: infer RouteParamSchemaMap;
      query: infer RouteQuerySchema;
    }
    ? _GetRouteSchema<
        Rest,
        RoutePathChildren,
        Type,
        RouteParamSchemaMap & Params,
        GetLayoutQueryParamsSchema<RouteQuerySchema> & PageQueryParamMap
      >
    : never
  : GetMatchingRoute<Path, Routes> extends {
      type: infer RouteType extends Type;
      ["~paramSchemaMap"]: infer RouteParamSchemaMap;
      query: infer RouteQuerySchema;
    }
  ? {
      type: RouteType;
      params: StrictEmptyObject<Prettify<RouteParamSchemaMap & Params>>;
      query: {
        page: StrictEmptyObject<
          Prettify<
            PageQueryParamMap &
              GetPageQueryParamsSchema<RouteQuerySchema> &
              GetLayoutQueryParamsSchema<RouteQuerySchema>
          >
        >;
        layout: StrictEmptyObject<
          Prettify<
            PageQueryParamMap & GetLayoutQueryParamsSchema<RouteQuerySchema>
          >
        >;
      };
    }
  : never;

/**
 * Shallow merge where the child wins. An optional key on the child may not be
 * set, in which case the parent's value is kept, so its type is a union of both.
 */
type MergeStaticData<Parent, Child> = Child extends unknown // Distribute over unions
  ? Parent extends unknown
    ? _MergeStaticData<Parent, Child>
    : never
  : never;

type _MergeStaticData<Parent, Child> = keyof Child extends never
  ? Parent
  : keyof Parent extends never
  ? Child
  : Prettify<
      {
        // Always set by the parent, so never undefined on the child
        [K in keyof Parent as K extends keyof Child
          ? undefined extends Parent[K]
            ? never
            : K
          : K]: K extends keyof Child
          ? undefined extends Child[K]
            ? Exclude<Child[K], undefined> | Parent[K]
            : Child[K]
          : Parent[K];
      } & {
        [K in keyof Child as K extends keyof Parent
          ? undefined extends Parent[K]
            ? K
            : never
          : K]: undefined extends Child[K]
          ? Child[K] | (K extends keyof Parent ? Parent[K] : never)
          : Child[K];
      }
    >;

/** Static data of the route at `Path`, including what it inherits. */
export type GetStaticData<
  Path extends string,
  RootRoute extends RouteBase
> = _GetStaticData<ClearTrailingSlash<Path>, [RootRoute]>;

type _GetStaticData<
  Path extends string,
  Routes extends readonly RouteBase[],
  Inherited = {}
> = Path extends `${infer First}/${infer Rest}`
  ? GetMatchingRoute<First, Routes> extends {
      children: infer Children extends readonly RouteBase[];
      staticData: { layout: infer Layout };
    }
    ? _GetStaticData<Rest, Children, MergeStaticData<Inherited, Layout>>
    : never
  : GetMatchingRoute<Path, Routes> extends {
      staticData: { layout: infer Layout; page: infer Page };
    }
  ? MergeStaticData<MergeStaticData<Inherited, Layout>, Page>
  : never;

type StaticDataInTree<Route> = Route extends RouteBase
  ?
      | Route["staticData"]["layout" | "page"]
      | (Route["children"] extends readonly RouteBase[]
          ? StaticDataInTree<Route["children"][number]>
          : never)
  : never;

type KeyOfUnion<T> = T extends unknown ? keyof T : never;
type ValueOfUnion<T, K> = T extends unknown
  ? K extends keyof T
    ? T[K]
    : never
  : never;
type PartialUnion<T> = {
  readonly [K in KeyOfUnion<T>]?: ValueOfUnion<T, K>;
};

export interface RouteMatch<in out RootRoute extends RouteBase> {
  /** Path of the matched page as defined in the routes, e.g. `/(shop)/items/[itemId]`. */
  readonly path: string;
  /** Includes inherited data. Any key in the tree may or may not be set on the matched page. */
  readonly staticData: PartialUnion<StaticDataInTree<RootRoute>>;
}

export type RouteAtPath<
  Path extends string,
  Route extends RouteBase,
  Type extends RouteType = RouteType
> = Path extends "/" ? Route : _RouteAtPath<Path, Route, Type>;

type _RouteAtPath<
  Path extends string,
  Route extends RouteBase,
  Type extends RouteType
> = Path extends `${infer First}/${infer Rest}`
  ? GetMatchingRoute<First, [Route]> extends {
      children: infer Children extends readonly RouteBase[];
    }
    ? _RouteAtPath<Rest, Children[number], Type>
    : never
  : GetMatchingRoute<Path, [Route]> extends infer Route extends RouteBase & {
      type: Type;
    }
  ? Route
  : never;

type UndefinedToNull<T> =
  // Force distribution so we can map over the union
  T extends any
    ? //
      T extends undefined
      ? null
      : T
    : never;

export type RouteRepresentation<Route extends RouteBase> =
  Route["params"] extends undefined
    ? Route["path"]
    : // Optional catch all (e.g. [[...param]]) is represented as undefined in params but null when using Next's useSelectedLayoutSegment(s) hooks
      UndefinedToNull<SchemaOutput<Route["params"]>>;

export type Prettify<T> = {
  [K in keyof T]: T[K];
} & {};

export type SchemaInput<T> = T extends StandardSchemaV1
  ? StandardSchemaV1.InferInput<T>
  : never;

export type SchemaOutput<T> = T extends StandardSchemaV1
  ? StandardSchemaV1.InferOutput<T>
  : never;

export type GetParserMapInput<T extends Record<string, Parser<any>>> = {
  readonly [K in keyof T]?: T[K] extends Parser<infer U> ? U | null : never;
};

// TODO: check how to handle null/default values
export type GetParserMapOutput<T extends Record<string, Parser<any>>> =
  inferParserType<T>;

export type GetParamMapInput<ParamSchema> = {
  readonly [K in keyof ParamSchema]: ParamSchema[K] extends AnyParamSchema
    ? SchemaInput<ParamSchema[K]>
    : never;
};

abstract class TaggedError extends Error {
  abstract readonly _tag: string;
}

/**
 * Occurs when a given path param does not match the expected schema. Given
 * ```ts
 * const routes = page({ path: "[id]", params: z.uuid() })
 * ```
 * the path `/not-a-uuid` would result in an error stating the path is not a valid uuid.
 */
class RoutingValidationError extends TaggedError {
  readonly _tag = "RoutingValidationError";
  readonly expected: AnyParamValue;
  readonly actual: unknown;
  readonly path: string;
  readonly issues: readonly StandardSchemaV1.Issue[];

  constructor(args: {
    expected: AnyParamValue;
    actual: unknown;
    path: string;
    issues: readonly StandardSchemaV1.Issue[];
  }) {
    super(`Expected ${args.expected}, got ${args.actual} at path ${args.path}`);
    this.expected = args.expected;
    this.actual = args.actual;
    this.path = args.path;
    this.issues = args.issues;
  }

  static is(error: unknown): error is RoutingValidationError {
    return (
      typeof error === "object" &&
      error !== null &&
      "_tag" in error &&
      error._tag ===
        ("RoutingValidationError" satisfies RoutingValidationError["_tag"])
    );
  }
}

export type RoutingNoMatchingRouteErrorType = "noMatch" | "matchedWrongType";

/**
 * Occurs when a given path does not match any route. Given
 * ```ts
 * const routes = page({ path: "hello" })
 * ```
 * the path `/not-a-path` would result in an error stating that no matching route was found for `/not-a-path` out of `['hello']`.
 */
export class RoutingNoMatchingRouteError extends TaggedError {
  readonly _tag = "RoutingNoMatchingRouteError";
  readonly path: string;
  readonly expectedTypes: readonly RouteType[];
  readonly pathCandidates: readonly { path: string; type: RouteType }[];
  readonly type: RoutingNoMatchingRouteErrorType;

  constructor(args: {
    readonly path: string;
    readonly expectedTypes: readonly RouteType[];
    readonly pathCandidates: readonly { path: string; type: RouteType }[];
    readonly type: RoutingNoMatchingRouteErrorType;
  }) {
    super(
      `No matching route found for path ${
        args.path
      }, excepted to find a type ${args.expectedTypes.join(
        ", "
      )} out of ${args.pathCandidates
        .map((p) => `${p.path} (${p.type})`)
        .join(", ")}`
    );
    this.path = args.path;
    this.pathCandidates = args.pathCandidates;
    this.type = args.type;
    this.expectedTypes = args.expectedTypes;
  }

  static is(error: unknown): error is RoutingNoMatchingRouteError {
    return (
      typeof error === "object" &&
      error !== null &&
      "_tag" in error &&
      error._tag ===
        ("RoutingNoMatchingRouteError" satisfies RoutingNoMatchingRouteError["_tag"])
    );
  }
}

/**
 * Occurs when the routing library encounters an internal defect. This is a
 * bug in the routing library and should be reported.
 */
export class RoutingInternalDefectError extends TaggedError {
  readonly _tag = "RoutingInternalDefectError";
  readonly metaData?: Record<string, unknown>;

  constructor(args: { message: string; metaData?: Record<string, unknown> }) {
    super(args.message);
    this.metaData = args.metaData;
  }

  static is(error: unknown): error is RoutingInternalDefectError {
    return (
      typeof error === "object" &&
      error !== null &&
      "_tag" in error &&
      error._tag ===
        ("RoutingInternalDefectError" satisfies RoutingInternalDefectError["_tag"])
    );
  }
}

// A caller must supply params that work for every possible path. Static
// routes consume no keys, so exclude their strict empty map from the intersection.
type IntersectParams<T> = (
  T extends unknown ? (params: string extends keyof T ? {} : T) => void : never
) extends (params: infer Params) => void
  ? Params
  : never;

// Only static pages have a string index signature (Record<string, never>).
// The empty object check also rejects never when the path has no page.
type HrefArgs<Params, Query> = string extends keyof Params
  ? {} extends Params
    ? [params?: Params, query?: Query]
    : never
  : [params: IntersectParams<GetParamMapInput<Params>>, query?: Query];

declare const href: unique symbol;

/** A path made by `routes.href()` or `routes.hrefSafe()`, so always on this site. */
export type Href = string & { readonly [href]: true };

type HrefSafeReturn =
  | {
      readonly ok: true;
      readonly data: Href;
      readonly error?: undefined;
    }
  | {
      readonly ok: false;
      readonly data?: undefined;
      readonly error: RoutingValidationError | RoutingNoMatchingRouteError;
    };

export type GetRouteSchemaReturn<
  RootRoute extends RouteBase,
  Path extends string
> =
  | {
      readonly ok: true;
      readonly data: {
        readonly schema: GetRouteSchema<Path, RootRoute>;
        readonly matchedType: RouteType;
        readonly staticData: object;
      };
      readonly error?: undefined;
    }
  | {
      readonly ok: false;
      readonly data?: undefined;
      readonly error: RoutingNoMatchingRouteError;
    };

type SegmentKind =
  | "group"
  | "static"
  | "param"
  | "catchAll"
  | "optionalCatchAll";

const getSegmentKind = (path: string): SegmentKind => {
  if (path.startsWith("(") && path.endsWith(")")) return "group";
  if (path.startsWith("[[...")) return "optionalCatchAll";
  if (path.startsWith("[...")) return "catchAll";
  if (path.startsWith("[")) return "param";
  return "static";
};

const decodeSegment = (segment: string) => {
  try {
    return decodeURIComponent(segment);
  } catch {
    return segment;
  }
};

interface RouteCandidate {
  readonly route: RouteBase;
  readonly path: string;
}

const getChildren = ({ route, path }: RouteCandidate): RouteCandidate[] => {
  if (route.children === undefined) return [];

  return route.children.map((child) => ({
    route: child,
    path: `${path}/${child.path}`,
  }));
};

/** The route and all groups directly inside of it, which share the same URL. */
const withGroups = (candidate: RouteCandidate): RouteCandidate[] => [
  candidate,
  ...getChildren(candidate)
    .filter(({ route }) => getSegmentKind(route.path) === "group")
    .flatMap(withGroups),
];

/**
 * Path of the page (as defined in the routes) that matches the URL segments.
 * Takes all routes that share the current URL, as the same segment can be
 * defined in multiple groups. Same precedence as Next:
 * static > [param] > [...param] > [[...param]]
 */
const findPagePath = (
  current: readonly RouteCandidate[],
  segments: readonly string[]
): string | undefined => {
  if (current.length === 0) return undefined;

  const candidates = current.flatMap(withGroups);
  const children = candidates.flatMap(getChildren);
  const ofKind = (kind: SegmentKind) =>
    children.filter(({ route }) => getSegmentKind(route.path) === kind);

  const [segment, ...rest] = segments;

  if (segment === undefined) {
    return (
      candidates.find(({ route }) => route.type === "page")?.path ??
      findPagePath(ofKind("optionalCatchAll"), [])
    );
  }

  return (
    findPagePath(
      ofKind("static").filter(({ route }) => route.path === segment),
      rest
    ) ??
    findPagePath(ofKind("param"), rest) ??
    // Catch all segments consume the rest of the URL
    findPagePath(ofKind("catchAll"), []) ??
    findPagePath(ofKind("optionalCatchAll"), [])
  );
};

const assignDefined = (
  target: Record<string, unknown>,
  source: object
): void => {
  for (const [key, value] of Object.entries(source)) {
    if (value !== undefined) target[key] = value;
  }
};

export abstract class Routes<
  const in out RootRoute extends RouteBase & {
    path: "";
    type: "page" | "layout";
  }
> {
  readonly ["~routes"]: RootRoute;
  constructor(routes: RootRoute) {
    this["~routes"] = routes;
  }

  // static ["~fillInPathParams"](
  //   path: string,
  //   nonEncodedParams: Record<string, string | string[]>
  // ) {
  //   return path.replace(
  //     /\[\[\.{3}([^\]]+)\]\]|\[\.{3}([^\]]+)\]|\[([^\]]+)\]/g,
  //     (_, optionalCatchAllKey, catchAllKey, singleKey) => {
  //       // Optional catch-all: [[...param]]
  //       if (optionalCatchAllKey) {
  //         const value = nonEncodedParams[optionalCatchAllKey];
  //         if (
  //           value === undefined ||
  //           (Array.isArray(value) && value.length === 0)
  //         ) {
  //           return ""; // remove segment entirely
  //         }
  //         if (!Array.isArray(value)) {
  //           throw new RoutingInternalDefectError({
  //             message: `Expected array for optional catch-all param: ${optionalCatchAllKey}, received ${value} out of ${JSON.stringify(
  //               nonEncodedParams
  //             )}`,
  //             metaData: {
  //               params: nonEncodedParams,
  //               path,
  //               key: optionalCatchAllKey,
  //             },
  //           });
  //         }
  //         return value.map((v) => encodeURIComponent(v)).join("/");
  //       }

  //       // Required catch-all: [...param]
  //       if (catchAllKey) {
  //         const value = nonEncodedParams[catchAllKey];
  //         if (!Array.isArray(value) || value.length === 0) {
  //           throw new RoutingInternalDefectError({
  //             message: `Missing or empty required catch-all param: ${catchAllKey}, received ${value} out of ${JSON.stringify(
  //               nonEncodedParams
  //             )}`,
  //             metaData: { params: nonEncodedParams, path, key: catchAllKey },
  //           });
  //         }
  //         return value.map((v) => encodeURIComponent(v)).join("/");
  //       }
  //       const value = nonEncodedParams[singleKey];

  //       // Single param: [param]
  //       if (value === undefined) {
  //         throw new RoutingInternalDefectError({
  //           message: `Missing parameter: ${singleKey}`,
  //           metaData: { params: nonEncodedParams, path, key: singleKey },
  //         });
  //       }
  //       if (Array.isArray(value)) {
  //         throw new RoutingInternalDefectError({
  //           message: `Expected string for single param: ${singleKey}`,
  //           metaData: { params: nonEncodedParams, path, key: singleKey },
  //         });
  //       }
  //       return encodeURIComponent(value);
  //     }
  //   );
  // }
  static ["~fillInPathParams"](
    path: string,
    nonEncodedParams: Record<string, string | string[]>
  ) {
    const segments = path.split("/");

    return segments
      .map((segment) => {
        // Optional catch-all: [[...param]]
        if (segment.startsWith("[[...") && segment.endsWith("]]")) {
          const key = segment.slice(5, -2);
          const value = nonEncodedParams[key];
          if (
            value === undefined ||
            (Array.isArray(value) && value.length === 0)
          ) {
            return undefined; // remove segment entirely
          }
          if (!Array.isArray(value)) {
            throw new RoutingInternalDefectError({
              message: `Expected array for optional catch-all param: ${key}`,
              metaData: { params: nonEncodedParams, path, key },
            });
          }
          return value.map((v) => encodeURIComponent(v)).join("/");
        }

        // Required catch-all: [...param]
        if (segment.startsWith("[...") && segment.endsWith("]")) {
          const key = segment.slice(4, -1);
          const value = nonEncodedParams[key];
          if (!Array.isArray(value) || value.length === 0) {
            throw new RoutingInternalDefectError({
              message: `Missing or empty required catch-all param: ${key}`,
              metaData: { params: nonEncodedParams, path, key },
            });
          }
          return value.map((v) => encodeURIComponent(v)).join("/");
        }

        // Single param: [param]
        if (segment.startsWith("[") && segment.endsWith("]")) {
          const key = segment.slice(1, -1);
          const value = nonEncodedParams[key];
          if (value === undefined) {
            throw new RoutingInternalDefectError({
              message: `Missing parameter: ${key}`,
              metaData: { params: nonEncodedParams, path, key },
            });
          }
          if (Array.isArray(value)) {
            throw new RoutingInternalDefectError({
              message: `Expected string for single param: ${key}`,
              metaData: { params: nonEncodedParams, path, key },
            });
          }
          return encodeURIComponent(value);
        }

        // Static segment
        return segment;
      })
      .join("/");
  }

  static ["~stripGroups"](path: string) {
    const pathname = path
      .split("/")
      .filter((segment) => !(segment.startsWith("(") && segment.endsWith(")")))
      .join("/");
    return pathname || "/";
  }
  static ["~getDynamicRouteKey"](path: string) {
    if (path.startsWith("[[...") && path.endsWith("]]")) {
      return path.slice(5, -2);
    }
    if (path.startsWith("[...") && path.endsWith("]")) {
      return path.slice(4, -1);
    }
    if (path.startsWith("[") && path.endsWith("]")) {
      return path.slice(1, -1);
    }
    return undefined;
  }

  ["~getRouteSchemaCache"] = new Map<
    string,
    GetRouteSchemaReturn<RootRoute, string>
  >();

  ["~getRouteSchema"]<const Path extends string>(
    path: LazyAllPaths<[RootRoute], Path>
  ): GetRouteSchemaReturn<RootRoute, Path> {
    const cached = this["~getRouteSchemaCache"].get(path);
    if (cached !== undefined) {
      return cached as any;
    }

    const res = {
      params: {} as Record<string, AnyParamSchema | undefined>,
      query: {
        layout: {} as Record<string, Parser<any>>,
        page: {} as Record<string, Parser<any>>,
      },
    };
    const staticData: Record<string, unknown> = {};
    let pathSegments = path.split("/");

    if (path.endsWith("/")) {
      pathSegments.pop();
    }

    let routeCandidates: readonly RouteBase[] = [this["~routes"]];
    let matchedType: RouteType | undefined;

    while (true) {
      const currentSegment = pathSegments.shift();

      if (currentSegment === undefined) {
        break;
      }

      const currentRoute = routeCandidates.find(
        (route) => route.path === currentSegment
      );

      if (currentRoute === undefined) {
        return {
          ok: false,
          error: new RoutingNoMatchingRouteError({
            path: path,
            pathCandidates: routeCandidates.map((route) => ({
              path: route.path,
              type: route["type"],
            })),
            expectedTypes: ["page", "layout", "group"],
            type: "noMatch",
          }),
        };
      }
      routeCandidates = currentRoute.children ?? [];
      matchedType = currentRoute["type"];

      const dynamicRouteKey = Routes["~getDynamicRouteKey"](currentRoute.path);
      if (dynamicRouteKey !== undefined) {
        if (currentRoute.params !== undefined) {
          res.params[dynamicRouteKey] = currentRoute.params;
        } else {
          res.params[dynamicRouteKey] = undefined;
        }
      }

      assignDefined(staticData, currentRoute.staticData.layout);
      if (pathSegments.length === 0) {
        assignDefined(staticData, currentRoute.staticData.page);
      }

      if (currentRoute.query !== undefined) {
        // Merge in params of all layouts above this route for both pages and layouts
        for (const key of Object.keys(currentRoute.query.layout)) {
          res.query.layout[key] = currentRoute.query.layout[
            key as keyof typeof currentRoute.query.layout
          ] as any;
          res.query.page[key] = currentRoute.query.layout[
            key as keyof typeof currentRoute.query.layout
          ] as any;
        }
      }

      if (currentRoute.query !== undefined) {
        // Page query params are only added for that specific page
        if (pathSegments.length === 0) {
          for (const key of Object.keys(currentRoute.query.page)) {
            res.query.page[key] = currentRoute.query.page[
              key as keyof typeof currentRoute.query.page
            ] as any;
          }
        }
      }
    }

    const returnValue = {
      ok: true as const,
      data: {
        schema: res as GetRouteSchema<Path, RootRoute>,
        matchedType: matchedType,
        // Shared between calls through the cache
        staticData: Object.freeze(staticData),
      },
    };

    this["~getRouteSchemaCache"].set(path, returnValue as any);

    return returnValue as any;
  }

  /**
   * Static data of a route, including what it inherits from its parents.
   * Throws a {@link RoutingNoMatchingRouteError} if the route is not found.
   */
  getStaticData<const Path extends string>(
    path: LazyAllPaths<[RootRoute], Path> & string
  ): GetStaticData<Path, RootRoute> {
    const res = this["~getRouteSchema"](path as string);
    if (res.ok === false) {
      throw res.error;
    }
    return res.data.staticData as GetStaticData<Path, RootRoute>;
  }

  /**
   * Finds the page for an actual pathname, e.g. `/items/123` matches `/items/[itemId]`.
   * Does not run param schemas. Rewrites are not taken into account and a
   * `basePath` has to be removed first. Parallel and intercepting routes are not
   * supported.
   *
   * @param pathname without query string or hash, e.g. `location.pathname`
   * @returns `null` if no page matches
   */
  match(pathname: string): RouteMatch<RootRoute> | null {
    const segments = pathname
      .split("/")
      .filter((segment) => segment !== "")
      .map(decodeSegment);
    const pagePath = findPagePath(
      [{ route: this["~routes"], path: "" }],
      segments
    );
    if (pagePath === undefined) {
      return null;
    }
    const path = pagePath === "" ? "/" : pagePath;
    return {
      path,
      staticData: this.getStaticData(
        path as any
      ) as RouteMatch<RootRoute>["staticData"],
    };
  }

  /**
   * @returns a `{ok: true, data: D} | {ok: false, error: E}` union with
   * - data: an URL with each segment URL encoded
   * - error:
   *   - {@link RoutingValidationError}: a provided param does not match the expected schema, or is an empty string
   *   - {@link RoutingNoMatchingRouteError}: the path does not match any route, or the last segment does not match a page
   */
  hrefSafe<
    const Path extends string,
    const RouteSchema extends GetRouteSchema<Path, RootRoute, "page">
  >(
    path: LazyAllPaths<[RootRoute], Path, "page">,
    ...args: HrefArgs<
      RouteSchema["params"],
      GetParserMapInput<RouteSchema["query"]["page"]>
    >
  ): HrefSafeReturn {
    const schemaRes = this["~getRouteSchema"](path as string);
    if (schemaRes.ok === false) {
      return schemaRes;
    }

    if (schemaRes.data.matchedType !== "page") {
      return {
        ok: false,
        error: new RoutingNoMatchingRouteError({
          path: path,
          pathCandidates: [{ path: path, type: schemaRes.data.matchedType }],
          expectedTypes: ["page"],
          type: "matchedWrongType",
        }),
      };
    }

    const [params = {}, query = {}] = args;
    const parsedNonEncodedParams: Record<string, string> = {};

    for (const dynamicRouteKey of Object.keys(schemaRes.data.schema.params)) {
      const paramsSchema: StandardSchemaV1<string> | undefined =
        schemaRes.data.schema.params[
          dynamicRouteKey as keyof typeof schemaRes.data.schema.params
        ];

      if (paramsSchema === undefined) {
        parsedNonEncodedParams[dynamicRouteKey] = params[
          dynamicRouteKey as keyof typeof params
        ] as string;
      } else {
        const parseRes = (paramsSchema as StandardSchemaV1<string>)[
          "~standard"
        ].validate(params[dynamicRouteKey as keyof typeof params]);
        if (parseRes instanceof Promise) {
          throw new RoutingInternalDefectError({
            message: `Schema at ${dynamicRouteKey} of ${path} is async, only sync schemas are supported`,
          });
        }
        if (parseRes.issues !== undefined) {
          return {
            ok: false,
            error: new RoutingValidationError({
              expected: paramsSchema,
              actual: params[dynamicRouteKey as keyof typeof params],
              path: path,
              issues: parseRes.issues,
            }),
          };
        }
        parsedNonEncodedParams[dynamicRouteKey] = parseRes.value;
      }

      const value: AnyParamValue = parsedNonEncodedParams[dynamicRouteKey];
      if (value === "" || (Array.isArray(value) && value.includes(""))) {
        return {
          ok: false,
          error: new RoutingValidationError({
            expected: "a non-empty string",
            actual: params[dynamicRouteKey as keyof typeof params],
            path: path,
            issues: [
              { message: "Expected a non-empty string", path: [dynamicRouteKey] },
            ],
          }),
        };
      }
    }

    // Strip groups first, as param values can also look like a group
    const urlWithParams = Routes["~fillInPathParams"](
      Routes["~stripGroups"](path),
      parsedNonEncodedParams
    );
    // Browsers read a leading `//` or `/\` as another site, and ignore tabs and newlines
    if (/^\/[\t\n\r]*[\\/]/.test(urlWithParams)) {
      throw new RoutingInternalDefectError({
        message: `${path} results in a URL on another site: ${urlWithParams}`,
        metaData: { params: parsedNonEncodedParams, path },
      });
    }
    const serializer = createSerializer(schemaRes.data.schema.query.page);
    const queryString = serializer(query as any);
    const url = `${urlWithParams}${queryString}` as Href;

    return {
      ok: true,
      data: url,
    };
  }

  /** Like {@link hrefSafe} but throws the error. */
  href<
    const Path extends string,
    const RouteSchema extends GetRouteSchema<Path, RootRoute, "page">
  >(
    path: LazyAllPaths<[RootRoute], Path, "page"> & string,
    ...args: HrefArgs<
      RouteSchema["params"],
      GetParserMapInput<RouteSchema["query"]["page"]>
    >
  ): Href {
    const res = this.hrefSafe(path as string, ...args);
    if (res.ok) {
      return res.data;
    }
    throw res.error;
  }

  ["~parseSafe"]<
    const Path extends string,
    const RouteSchema extends GetRouteSchema<Path, RootRoute>
  >(
    path: LazyAllPaths<[RootRoute], Path>,
    target: "page" | "layout",
    props: MapAwaited<RawPageProps>
  ): PageParseSafeReturn<RouteSchema> {
    const schemaRes = this["~getRouteSchema"](path as string);
    if (schemaRes.ok === false) {
      return schemaRes;
    }

    if (target === "page" && schemaRes.data.matchedType !== "page") {
      return {
        ok: false,
        error: new RoutingNoMatchingRouteError({
          path: path,
          pathCandidates: [{ path: path, type: schemaRes.data.matchedType }],
          expectedTypes: ["page"],
          type: "matchedWrongType",
        }),
      };
    }

    const parsedParams: Record<string, string> = {};

    for (const key of Object.keys(schemaRes.data.schema.params)) {
      const paramSchema =
        schemaRes.data.schema.params[
          key as keyof typeof schemaRes.data.schema.params
        ];
      if (paramSchema === undefined) {
        // @ts-expect-error: TODO: check if this is correct
        parsedParams[key] = props.params[key];
      } else {
        const parseRes = (paramSchema as StandardSchemaV1<string>)[
          "~standard"
        ].validate(props.params[key as keyof typeof props.params]);

        if (parseRes instanceof Promise) {
          throw new RoutingInternalDefectError({
            message: `Schema at ${key} of ${path} is async, only sync schemas are supported`,
          });
        }

        if (parseRes.issues !== undefined) {
          return {
            ok: false,
            error: new RoutingValidationError({
              expected: paramSchema,
              actual: props.params[key as keyof typeof props.params],
              path: path,
              issues: parseRes.issues,
            }),
          };
        }
        parsedParams[key] = parseRes.value;
      }
    }
    const queryParamParser = createLoader(schemaRes.data.schema.query[target]);
    // TODO: check if this can throw
    const queryParseRes = queryParamParser(props.searchParams);

    return {
      ok: true,
      data: {
        params: parsedParams as RouteParamsOutput<RouteSchema>,
        query: queryParseRes as PageQueryOutput<RouteSchema>,
      },
    };
  }

  parsePageSafe<
    const Path extends string,
    const RouteSchema extends GetRouteSchema<Path, RootRoute, "page">
  >(
    path: LazyAllPaths<[RootRoute], Path, "page">,
    props: MapAwaited<RawPageProps>
  ): PageParseSafeReturn<RouteSchema> {
    return this["~parseSafe"](path as string, "page", props);
  }

  parseLayoutSafe<
    const Path extends string,
    const RouteSchema extends GetRouteSchema<Path, RootRoute>
  >(
    path: LazyAllPaths<[RootRoute], Path>,
    props: MapAwaited<RawPageProps>
  ): LayoutParseSafeReturn<RouteSchema> {
    return this["~parseSafe"](path as string, "layout", props);
  }

  implementPage<const Path extends string, const Out>(
    path: LazyAllPaths<[RootRoute], Path, "page">,
    implementation: PageImplementation<RootRoute, Path, Out>
  ): (props: RawPageProps) => Out {
    const safeParser = async (props: RawPageProps) => {
      const params = await props.params;
      const searchParams = await props.searchParams;
      return this.parsePageSafe(path as string, {
        params,
        searchParams,
      });
    };

    const unsafeParser = async (props: RawPageProps) => {
      const params = await props.params;
      const searchParams = await props.searchParams;
      const res = this.parsePageSafe(path as string, {
        params,
        searchParams,
      });
      if (res.ok) {
        return res.data;
      }
      throw res.error;
    };

    return (props: RawPageProps) => {
      const parsedSafe = safeParser(props);
      const parsed = unsafeParser(props);
      return implementation({
        props,
        parsedSafe,
        parsed,
      });
    };
  }

  implementLayout<const Path extends string, const Out>(
    path: LazyAllPaths<[RootRoute], Path, RouteType>,
    implementation: LayoutImplementation<RootRoute, Path, Out>
  ): (props: RawLayoutProps) => Out {
    const safeParser = async (props: RawLayoutProps) => {
      const params = await props.params;
      const searchParams = await props.searchParams;
      return this.parseLayoutSafe(path as string, {
        params,
        searchParams,
      });
    };

    const unsafeParser = async (props: RawLayoutProps) => {
      const params = await props.params;
      const searchParams = await props.searchParams;
      const res = this.parseLayoutSafe(path as string, {
        params,
        searchParams,
      });
      if (res.ok) {
        return res.data;
      }
      throw res.error;
    };

    return (props: RawLayoutProps) => {
      const parsedSafe = safeParser(props);
      const parsed = unsafeParser(props);
      return implementation({
        props,
        parsedSafe,
        parsed,
      });
    };
  }

  abstract usePageQuery<const Path extends string>(
    path: LazyAllPaths<[RootRoute], Path, "page"> & string,
    options?: Partial<
      UseQueryStatesOptions<
        GetRouteSchema<Path, RootRoute, "page">["query"]["page"]
      >
    >
  ): UseQueryStatesReturn<
    GetRouteSchema<Path, RootRoute, "page">["query"]["page"]
  >;
  abstract useLayoutQuery<const Path extends string>(
    path: LazyAllPaths<[RootRoute], Path> & string,
    options?: Partial<
      UseQueryStatesOptions<
        GetRouteSchema<Path, RootRoute, "layout">["query"]["page"]
      >
    >
  ): UseQueryStatesReturn<
    GetRouteSchema<Path, RootRoute, "layout">["query"]["layout"]
  >;

  /** Note this does no runtime validation. */
  abstract useSelectedLayoutSegment<const Path extends string>(
    path: LazyAllPaths<[RootRoute], Path> & string
  ): RouteRepresentation<
    AbsorbUndefined<
      RouteAtPath<Path, RootRoute, RouteType>["children"],
      never
    >[number]
  > | null;

  /** Note this does no runtime validation. */
  abstract useSelectedLayoutSegments<const Path extends string>(
    path: LazyAllPaths<[RootRoute], Path> & string
  ): LayoutSegments<RouteAtPath<Path, RootRoute, RouteType>["children"]>;

  /** {@link match} for the current pathname. */
  abstract useMatch(): RouteMatch<RootRoute> | null;

  /** Note this does no runtime validation. */
  abstract useParams<const Path extends string>(
    path: LazyAllPaths<[RootRoute], Path> & string
  ): Prettify<RouteParamsOutput<GetRouteSchema<Path, RootRoute>>>;
}

interface PageImplementation<
  in out RootRoute extends RouteBase,
  in out Path extends string,
  in out Out,
  in out RouteSchema extends GetRouteSchema<Path, RootRoute> = GetRouteSchema<
    Path,
    RootRoute
  >
> {
  (args: {
    props: RawPageProps;
    parsedSafe: Promise<PageParseSafeReturn<RouteSchema>>;
    parsed: Promise<PageParseReturn<RouteSchema>>;
  }): Out;
}
type PageParseSafeReturn<RouteSchema extends GetRouteSchema<any, any>> =
  | {
      readonly ok: true;
      readonly data: {
        readonly params: RouteParamsOutput<RouteSchema>;
        readonly query: PageQueryOutput<RouteSchema>;
      };
      readonly error?: undefined;
    }
  | {
      readonly ok: false;
      readonly data?: undefined;
      readonly error: RoutingValidationError | RoutingNoMatchingRouteError;
    };

export interface PageParseReturn<
  in out RouteSchema extends GetRouteSchema<any, any>
> {
  readonly params: RouteParamsOutput<RouteSchema>;
  readonly query: PageQueryOutput<RouteSchema>;
}

export interface LayoutImplementation<
  in out RootRoute extends RouteBase,
  in out Path extends string,
  in out Out,
  in out RouteSchema extends GetRouteSchema<Path, RootRoute> = GetRouteSchema<
    Path,
    RootRoute,
    RouteType
  >
> {
  (args: {
    props: RawLayoutProps;
    parsedSafe: Promise<LayoutParseSafeReturn<RouteSchema>>;
    parsed: Promise<LayoutParseReturn<RouteSchema>>;
  }): Out;
}

export type LayoutParseSafeReturn<
  RouteSchema extends GetRouteSchema<any, any>
> =
  | {
      readonly ok: true;
      readonly data: {
        readonly params: RouteParamsOutput<RouteSchema>;
        readonly query: LayoutQueryOutput<RouteSchema>;
      };
      readonly error?: undefined;
    }
  | {
      readonly ok: false;
      readonly data?: undefined;
      readonly error: RoutingValidationError | RoutingNoMatchingRouteError;
    };

export interface LayoutParseReturn<
  in out RouteSchema extends GetRouteSchema<any, any>
> {
  readonly params: RouteParamsOutput<RouteSchema>;
  readonly query: LayoutQueryOutput<RouteSchema>;
}

export type MapAwaited<T> = {
  [K in keyof T]: Awaited<T[K]>;
};

export interface RawPageProps {
  readonly params: Promise<Record<string, string | string[]>>;
  readonly searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export interface RawLayoutProps extends RawPageProps {
  children: ReactNode;
}

export type RouteParamsOutput<RouteSchema extends GetRouteSchema<any, any>> = {
  [K in keyof RouteSchema["params"]]: SchemaOutput<RouteSchema["params"][K]>;
};

export type PageQueryOutput<RouteSchema extends GetRouteSchema<any, any>> =
  GetParserMapOutput<RouteSchema["query"]["page"]>;

export type LayoutQueryOutput<RouteSchema extends GetRouteSchema<any, any>> =
  GetParserMapOutput<RouteSchema["query"]["layout"]>;
