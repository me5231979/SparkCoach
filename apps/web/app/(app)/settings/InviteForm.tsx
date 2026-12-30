"use client";
import { useActionState } from "react";
import { invite, type InviteState } from "./actions";

export function InviteForm({ origin }: { origin: string }) {
  const [state, action, pending] = useActionState(invite, {} as InviteState);
  return (
    <>
      {state.error && <p className="error" role="alert">{state.error}</p>}
      {state.token && (
        <div className="ok" role="status">Send this invite link to {state.email}. It works once and expires in 14 days:
          <input readOnly value={`${origin}/invite/${state.token}`} aria-label="Invite link" style={{ marginTop: 6 }} /></div>
      )}
      <form action={action} className="card">
        <div className="grid2">
          <div><label htmlFor="email">Email</label><input id="email" name="email" type="email" required /></div>
          <div><label>Roles</label>
            <div className="row">{[["author", "Author (makes coaches)"], ["manager", "Manager (sees Insight)"], ["admin", "Admin"]].map(([v, l]) => (
              <label key={v} className="row" style={{ fontWeight: 400, margin: 0 }}><input type="checkbox" name="roles" value={v} /> {l}</label>))}</div>
            <p className="muted">Everyone is a learner.</p></div>
        </div>
        <button className="primary" disabled={pending}>Create invite link</button>
      </form>
    </>
  );
}
