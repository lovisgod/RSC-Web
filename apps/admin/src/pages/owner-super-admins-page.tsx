import { type FormEvent, useState } from "react";
import { Button } from "@rsc/ui";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { useAuth } from "../hooks/use-auth";
import { createSuperAdmin, deleteSuperAdmin, listSuperAdmins } from "../lib/api";

export function OwnerSuperAdminsPage() {
  const { user } = useAuth();
  return user?.role === "OWNER" ? (
    <SuperAdminsPanel ownerId={user.id} />
  ) : (
    <div className="panel-state">Only the Owner can manage Super Admin accounts.</div>
  );
}

function SuperAdminsPanel({ ownerId }: { ownerId: string }) {
  const queryClient = useQueryClient();
  const queryKey = ["owner-super-admins", ownerId];
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const list = useQuery({ queryKey, queryFn: listSuperAdmins });
  const create = useMutation({
    mutationFn: createSuperAdmin,
    onSuccess: () => queryClient.invalidateQueries({ queryKey }),
  });
  const remove = useMutation({
    mutationFn: deleteSuperAdmin,
    onSuccess: async () => {
      setConfirmId(null);
      await queryClient.invalidateQueries({ queryKey });
    },
  });
  const busy = create.isPending || remove.isPending;

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const form = event.currentTarget;
    const data = new FormData(form);
    const input = {
      name: String(data.get("name") ?? "").trim(),
      email: String(data.get("email") ?? "").trim(),
      phone: String(data.get("phone") ?? "").trim(),
      password: String(data.get("password") ?? ""),
    };
    const password = form.elements.namedItem("password");
    if (password instanceof HTMLInputElement) password.value = "";
    create.mutate(input, {
      onSuccess: () => form.reset(),
      onSettled: () => {
        input.password = "";
      },
    });
  }

  return (
    <main className="settings-page">
      <div className="settings-page__head">
        <p className="kicker">Owner Control</p>
        <h2>Super Admins</h2>
        <p>Add or remove Super Admin access. Only the Owner can use these controls.</p>
      </div>
      <section className="admin-settlement-settings">
        <h3>Add a Super Admin</h3>
        <form className="admin-settlement-settings__form" onSubmit={submit}>
          <label className="admin-settlement-field">
            Full name
            <input name="name" required minLength={2} maxLength={120} autoComplete="off" />
          </label>
          <label className="admin-settlement-field">
            Email
            <input name="email" type="email" required maxLength={254} autoComplete="off" />
          </label>
          <label className="admin-settlement-field">
            Phone
            <input name="phone" type="tel" required autoComplete="off" />
          </label>
          <label className="admin-settlement-field">
            Initial password
            <input
              name="password"
              type="password"
              required
              minLength={12}
              maxLength={72}
              autoComplete="new-password"
            />
          </label>
          <p>Use a unique password and share it privately with the new administrator.</p>
          <Button tone="navy" disabled={busy} type="submit">
            Add Super Admin
          </Button>
          {create.error && <p role="alert">{create.error.message}</p>}
          {create.isSuccess && <p role="status">Super Admin added.</p>}
        </form>
      </section>
      <section className="admin-settlement-settings">
        <h3>Current Super Admins</h3>
        {list.isPending && <p role="status">Loading Super Admins…</p>}
        {list.isError && <p role="alert">{list.error.message}</p>}
        {list.data?.length === 0 && <p>No Super Admins yet.</p>}
        <ul>
          {list.data?.map((account) => (
            <li key={account.id}>
              <strong>{account.name}</strong> ({account.email}) · {account.status}
              {confirmId === account.id ? (
                <div>
                  <p>
                    Remove {account.name}’s dashboard access? Their account history will be kept.
                  </p>
                  <Button
                    tone="navy"
                    type="button"
                    disabled={busy}
                    onClick={() => remove.mutate(account.id)}
                  >
                    Confirm removal
                  </Button>
                  <Button
                    tone="quiet"
                    type="button"
                    disabled={busy}
                    onClick={() => {
                      remove.reset();
                      setConfirmId(null);
                    }}
                  >
                    Cancel
                  </Button>
                </div>
              ) : (
                <Button
                  tone="quiet"
                  type="button"
                  disabled={busy || confirmId !== null}
                  aria-label={`Remove ${account.name}`}
                  onClick={() => {
                    remove.reset();
                    setConfirmId(account.id);
                  }}
                >
                  Remove
                </Button>
              )}
            </li>
          ))}
        </ul>
        {remove.error && <p role="alert">{remove.error.message}</p>}
        {remove.isSuccess && <p role="status">Super Admin removed.</p>}
      </section>
    </main>
  );
}
