import { usePathname } from "next/navigation.js";
import { expect, it, vi } from "vitest";
import { page, Routes } from "./router/client.js";

vi.mock("next/navigation.js", () => ({
  usePathname: vi.fn(),
  useParams: vi.fn(),
  useSelectedLayoutSegment: vi.fn(),
  useSelectedLayoutSegments: vi.fn(),
}));

const routes = new Routes(
  page("", { children: [page("[id]", { staticData: { private: true } })] })
);

it("Should match the current pathname", () => {
  vi.mocked(usePathname).mockReturnValue("/123");
  expect(routes.useMatch()).toEqual({
    path: "/[id]",
    staticData: { private: true },
  });

  vi.mocked(usePathname).mockReturnValue("/123/nope");
  expect(routes.useMatch()).toBeNull();
});
