import { notFound } from "next/navigation";
import { getProcess, versions } from "@spark/db";
import { validateProcess } from "@spark/core/validate";
import { requireCtx } from "../../../../lib/session";
import { archiveAction, restoreAction } from "../actions";
import { Editor } from "./Editor";

export const metadata = { title: "Edit a coach" };

export default async function EditCoach({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ drafted?: string; loaded?: string }> }) {
  const c = await requireCtx("author");
  const { id } = await params;
  const { drafted, loaded } = await searchParams;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const p = await getProcess(c.org.id, id);
  if (!p) notFound();
  const v = validateProcess(p.draft);
  const history = await versions(c.org.id, id);
  return (
    <>
      <p><a href="/studio">← All coaches</a></p>
      {drafted && <p className="ok" role="status">The AI drafted this coach. Check every step against the real system, fix names and checks, then publish.</p>}
      {loaded && /^\d+-/.test(loaded) && <p className="ok" role="status">Version {parseInt(loaded, 10)} is now the draft. Publish it to make it live.</p>}
      <Editor key={loaded ?? "draft"} id={id} initial={p.draft} initialErrors={v.ok ? [] : v.errors} systems={c.org.approvedDomains} status={p.status} version={p.latestVersion} />
      <h2>Versions</h2>
      {history.length ? (
        <div className="scroll"><table><thead><tr><th>Version</th><th>Published</th><th>By</th><th><span className="sr">Load</span></th></tr></thead><tbody>
          {history.map((h) => (
            <tr key={h.version}><td>v{h.version}</td><td className="muted">{h.published_at.toLocaleString()}</td><td>{h.by ?? "-"}</td>
              <td><form action={restoreAction}><input type="hidden" name="id" value={id} /><input type="hidden" name="version" value={h.version} /><button aria-label={`Load into draft: version ${h.version}`}>Load into draft</button></form></td></tr>
          ))}
        </tbody></table></div>
      ) : <p className="muted">Not published yet.</p>}
      <form action={archiveAction} style={{ marginTop: 24 }}><input type="hidden" name="id" value={id} /><button className="danger">Archive this coach</button></form>
    </>
  );
}
