import { cleanup, render, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { SetupCheck } from "./setup-check";

const { replace, status } = vi.hoisted(() => ({
  replace: vi.fn(),
  status: vi.fn(async () => ({ isSetUp: false })),
}));
vi.mock("next/navigation", () => ({ usePathname: () => "/work", useRouter: () => ({ replace }) }));
vi.mock("@/lib/api-client", () => ({ api: { getSetupStatus: status } }));

afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
  vi.clearAllMocks();
});
it("keeps the normal setup wizard as the default", async () => {
  vi.stubEnv("NEXT_PUBLIC_OPTIO_LOCAL_FIRST", "");
  render(<SetupCheck />);
  await waitFor(() => expect(replace).toHaveBeenCalledWith("/setup"));
});
it("opens Local work without requiring pod credentials when opted in", () => {
  vi.stubEnv("NEXT_PUBLIC_OPTIO_LOCAL_FIRST", "1");
  render(<SetupCheck />);
  expect(status).not.toHaveBeenCalled();
  expect(replace).not.toHaveBeenCalled();
});
