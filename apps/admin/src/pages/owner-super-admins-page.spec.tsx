import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { ThemeProvider } from "@rsc/ui";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { authStore } from "../stores/auth-store";
import { OwnerSuperAdminsPage } from "./owner-super-admins-page";

const api = vi.hoisted(() => ({
  listSuperAdmins: vi.fn(),
  createSuperAdmin: vi.fn(),
  deleteSuperAdmin: vi.fn(),
}));
vi.mock("../lib/api", () => api);

const account = {
  id: "admin-1",
  name: "Test Admin",
  email: "admin@example.com",
  phone: "08031234567",
  status: "ACTIVE",
};

function renderPage(role: string) {
  authStore.setUser({ id: "operator", role });
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <ThemeProvider>
      <QueryClientProvider client={client}>
        <OwnerSuperAdminsPage />
      </QueryClientProvider>
    </ThemeProvider>,
  );
}

describe("Owner Super Admins page", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    api.listSuperAdmins.mockResolvedValue([account]);
  });

  it("does not expose the account list or actions to Super Admins", () => {
    renderPage("SUPER_ADMIN");
    expect(screen.getByText(/Only the Owner/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Add Super Admin" })).not.toBeInTheDocument();
    expect(api.listSuperAdmins).not.toHaveBeenCalled();
  });

  it("adds a Super Admin and confirms removal before calling the API", async () => {
    api.createSuperAdmin.mockImplementation(async (input: unknown) => ({ ...(input as object) }));
    api.deleteSuperAdmin.mockResolvedValue(undefined);
    renderPage("OWNER");

    fireEvent.change(screen.getByLabelText("Full name"), { target: { value: "New Admin" } });
    fireEvent.change(screen.getByLabelText("Email"), { target: { value: "new@example.com" } });
    fireEvent.change(screen.getByLabelText("Phone"), { target: { value: "08031239999" } });
    fireEvent.change(screen.getByLabelText("Initial password"), {
      target: { value: "stage-unique-test-password" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Add Super Admin" }));
    await screen.findByText("Super Admin added.");
    expect(api.createSuperAdmin).toHaveBeenCalledOnce();
    expect(screen.getByLabelText("Initial password")).toHaveValue("");

    fireEvent.click(await screen.findByRole("button", { name: "Remove Test Admin" }));
    expect(api.deleteSuperAdmin).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(api.deleteSuperAdmin).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Remove Test Admin" }));
    fireEvent.click(screen.getByRole("button", { name: "Confirm removal" }));
    await waitFor(() => expect(api.deleteSuperAdmin.mock.calls[0]?.[0]).toBe(account.id));
    await screen.findByText("Super Admin removed.");
  });
});
