import { learnerTable, mostMissed, totals } from "@spark/db";
import { requireCtx } from "../../../lib/session";

export const metadata = { title: "Insight" };

export default async function Insight({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const c = await requireCtx("manager");
  const { error } = await searchParams;
  const [rows, missed, t] = await Promise.all([learnerTable(c.org.id), mostMissed(c.org.id), totals(c.org.id)]);
  const ready = rows.filter((r) => r.ready).length;
  return (
    <>
      <div className="row" style={{ justifyContent: "space-between" }}>
        <h1 style={{ margin: 0 }}>Insight</h1>
        <a className="btn" href="/insight-export">Download CSV</a>
      </div>
      {error && <p className="error" role="alert">{error}</p>}
      <div className="stats">
        {[["People", t.learners], ["Live coaches", t.coaches], ["Runs", t.runs], ["Able to do it alone", ready]].map(([l, v]) => (
          <div key={String(l)} className="card"><div className="stat">{v}</div><div className="muted">{l}</div></div>
        ))}
      </div>
      <h2>Who can do what</h2>
      <p className="muted">Independence: Guide 0%, Prompt 33%, On call 67%, Off 100%, averaged over the coach's on-screen steps. A skipped step counts as 0%. "Able alone" means every step at Off for two runs in a row.</p>
      <div className="scroll" role="region" aria-label="Who can do what" tabIndex={0}><table>
        <thead><tr><th>Person</th><th>Coach</th><th>Runs</th><th>Last independence</th><th>Able alone</th><th>Last run</th></tr></thead>
        <tbody>
          {rows.length ? rows.map((r) => (
            <tr key={`${r.userId}-${r.process}`}>
              <td>{r.name}</td><td>{r.process}</td><td>{r.runs}</td><td>{r.lastIndependence ?? "-"}%</td>
              <td>{r.ready ? <span className="pill live">Yes</span> : <span className="pill">Not yet</span>}</td>
              <td className="muted">{r.lastRun ? new Date(r.lastRun).toLocaleDateString() : "-"}</td>
            </tr>
          )) : <tr><td colSpan={6} className="muted">No runs yet. Once people use the coaches, their progress shows here.</td></tr>}
        </tbody>
      </table></div>
      <h2>Where people get stuck</h2>
      <div className="scroll" role="region" aria-label="Where people get stuck" tabIndex={0}><table>
        <thead><tr><th>Coach</th><th>Step</th><th>Misses</th><th>Miss rate</th><th>Skipped</th></tr></thead>
        <tbody>
          {missed.length ? missed.map((m) => <tr key={`${m.title}-${m.step_id}`}><td>{m.title}</td><td>{m.step_id}</td><td>{m.misses}</td><td>{m.total ? `${Math.round((100 * m.misses) / m.total)}%` : "-"}</td><td>{m.skips}</td></tr>)
            : <tr><td colSpan={5} className="muted">No missed or skipped steps yet.</td></tr>}
        </tbody>
      </table></div>
    </>
  );
}
