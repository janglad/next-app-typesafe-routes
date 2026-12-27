import {
  Routes as RouterBase,
  type AbsorbUndefined,
  type GetRouteSchema,
  type LayoutSegments,
  type LazyAllPaths,
  type Prettify,
  type RouteAtPath,
  type RouteBase,
  type RouteMatch,
  type RouteParamsOutput,
  type RouteRepresentation,
  type RouteType,
} from "./shared.js";

import {
  useSelectedLayoutSegment as useSelectedLayoutSegmentBase,
  useSelectedLayoutSegments as useSelectedLayoutSegmentsBase,
  useParams as useParamsBase,
  usePathname as usePathnameBase,
} from "next/navigation.js";
import {
  useQueryStates,
  type UseQueryStatesOptions,
  type UseQueryStatesReturn,
} from "nuqs";

export class Routes<
  const in out Routes extends RouteBase & {
    path: "";
    type: "page" | "layout";
  }
> extends RouterBase<Routes> {
  usePageQuery<const Path extends string>(
    path: LazyAllPaths<[Routes], Path, "page">,
    options?: Partial<
      UseQueryStatesOptions<GetRouteSchema<Path, Routes>["query"]["page"]>
    >
  ): UseQueryStatesReturn<GetRouteSchema<Path, Routes>["query"]["page"]> {
    const schema = this["~getRouteSchema"](path as string);
    if (schema.error) {
      throw schema.error;
    }

    return useQueryStates(schema.data.schema.query.page, options);
  }
  useLayoutQuery<const Path extends string>(
    path: LazyAllPaths<[Routes], Path>,
    options?: Partial<
      UseQueryStatesOptions<GetRouteSchema<Path, Routes>["query"]["layout"]>
    >
  ): UseQueryStatesReturn<GetRouteSchema<Path, Routes>["query"]["layout"]> {
    const schema = this["~getRouteSchema"](path as string);
    if (schema.error) {
      throw schema.error;
    }

    return useQueryStates(schema.data.schema.query.layout, options);
  }

  useSelectedLayoutSegment<const Path extends string>(
    _path: LazyAllPaths<[Routes], Path, RouteType> & string
  ): RouteRepresentation<
    AbsorbUndefined<
      RouteAtPath<Path, Routes, RouteType>["children"],
      never
    >[number]
  > | null {
    const useSelectedLayoutSegment = useSelectedLayoutSegmentBase();
    return useSelectedLayoutSegment as any;
  }
  useSelectedLayoutSegments<const Path extends string>(
    _path: LazyAllPaths<[Routes], Path> & string,
    parallelRouteKey?: string
  ): LayoutSegments<RouteAtPath<Path, Routes, RouteType>["children"]> {
    const useSelectedLayoutSegments =
      useSelectedLayoutSegmentsBase(parallelRouteKey);
    return useSelectedLayoutSegments as any;
  }

  useMatch(): RouteMatch<Routes> | null {
    return this.match(usePathnameBase());
  }

  useParams<const Path extends string>(
    _path: LazyAllPaths<[Routes], Path> & string
  ): Prettify<RouteParamsOutput<GetRouteSchema<Path, Routes>>> {
    const useParams = useParamsBase();
    return useParams as any;
  }
}

export * from "./shared.js";
