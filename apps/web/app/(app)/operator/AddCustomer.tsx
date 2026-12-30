"use client";
import { useActionState } from "react";
import { addCustomer, type AddCustomerState } from "./actions";

export function AddCustomer({ origin }: { origin: string }) {
  const [state, action, pending] = useActionState(addCustomer, {} as AddCustomerState);
  return (
    <>
      {state.error && <p className="error" role="alert">{state.error}</p>}
      {state.token && (
        <div className="ok" role="status">
          Send this invite link to {state.email}. It works once and expires in 14 days:
          <input readOnly value={`${origin}/invite/${state.token}`} aria-label="Invite link" style={{ marginTop: 6 }} />
        </div>
      )}
      <form action={action} className="card">
        <h2 style={{ marginTop: 0 }}>Add a customer</h2>
        <div className="grid2">
          <div><label htmlFor="name">Company name</label><input id="name" name="name" required /></div>
          <div><label htmlFor="adminEmail">Their admin's email (optional)</label><input id="adminEmail" name="adminEmail" type="email" /></div>
        </div>
        <p><button className="primary" disabled={pending}>Add customer</button></p>
      </form>
    </>
  );
}
