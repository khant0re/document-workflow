import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { diffWordsWithSpace } from "diff";
import {
  Layers,
  Plus,
  FileText,
  Check,
  ArrowLeft,
  Search,
  Clock3,
  Download,
  GitCompare,
  History,
  X,
  RotateCcw,
  FileDown,
  LogOut,
  ChevronsUpDown,
  ArrowUpRight,
  ChevronRight,
  Route,
  Inbox,
  Upload,
  CheckCircle2,
  CalendarDays,
  ZoomIn,
  ZoomOut,
  UserRound,
  Files,
} from "lucide-react";
import {
  preview,
  date,
  session,
  login,
  logout,
  list,
  history,
  decide,
  submit,
  mine,
  late,
  type Doc,
  type Session,
  type Entry,
} from "./service";
import "./style.css";

const fmt = (v: string) =>
  new Date(v.slice(0, 10) + "T12:00:00").toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
const moment = (v: string) =>
  new Date(v).toLocaleString("en-GB", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Almaty",
  });
function Avatar({ name }: { name: string }) {
  return (
    <span className={"avatar a" + (name.charCodeAt(0) % 4)}>
      {name
        .split(" ")
        .map((w) => w[0])
        .slice(0, 2)
        .join("")}
    </span>
  );
}
function Badge({ d }: { d: Doc }) {
  return <span className={"badge " + d.status.split(" ")[0]}>{d.status}</span>;
}
function Logo() {
  return (
    <div className="logo">
      <b>
        <Layers size={21} />
      </b>
      Register
    </div>
  );
}
function Modal({
  title,
  close,
  children,
}: {
  title: string;
  close: () => void;
  children: ReactNode;
}) {
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (e.key === "Escape") close();
    }
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [close]);
  return (
    <div
      className="veil"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <section role="dialog" aria-modal="true" aria-label={title}>
        <header>
          <h2>{title}</h2>
          <button className="icon" aria-label="Close" onClick={close}>
            <X />
          </button>
        </header>
        {children}
      </section>
    </div>
  );
}
function App() {
  const [viewingPast, past] = useState("");
  const [s, setS] = useState<Session>(),
    [docs, setDocs] = useState<Doc[]>([]),
    [id, pick] = useState("OPS-024"),
    [filter, setFilter] = useState("All"),
    [q, search] = useState(""),
    [modal, open] = useState(""),
    [error, fail] = useState(""),
    [busy, wait] = useState(false),
    [mobile, setMobile] = useState(false),
    [note, notify] = useState("");
  async function refresh() {
    const active = await session();
    const next = active.user ? await list() : [];
    setS(active);
    setDocs(next);
  }
  async function run(action: () => Promise<void>, message = "") {
    if (busy) return;
    fail("");
    wait(true);
    try {
      await action();
      await refresh();
      open("");
      if (message) {
        notify(message);
        setTimeout(() => notify(""), 3200);
      }
    } catch (e) {
      fail(String((e as Error).message));
    } finally {
      wait(false);
    }
  }
  useEffect(() => {
    void run(refreshOnce);
    async function refreshOnce() {
      if (!preview) {
        const a = await session();
        if (!a.user && a.demo) await login("mira");
      }
    }
  }, []);
  const staff = s?.staff || {},
    u = s?.user || "",
    name = staff[u] || u;
  const filters = ["All", "For me", "Overdue"];
  const filtered = (f: string) =>
    docs.filter((d) =>
      f === "For me" ? mine(d, u) : f === "Overdue" ? late(d) : true,
    );
  const rows = filtered(filter)
    .filter((d) =>
      [
        d.title,
        d.id,
        d.department,
        staff[d.owner],
        d.status,
        d.due,
        d.versions.at(-1)?.text,
        ...d.route.flat().map((a) => staff[a]),
      ]
        .join(" ")
        .toLowerCase()
        .includes(q.trim().toLowerCase()),
    )
    .sort(
      (a, b) =>
        Number(mine(b, u)) - Number(mine(a, u)) || a.id.localeCompare(b.id),
    );
  const d = rows.find((x) => x.id === id) || rows[0];
  function reset(id = "OPS-024") {
    past("");
    pick(id);
    setFilter("All");
    search("");
  }
  function close() {
    open("");
    fail("");
  }
  function switchUser(user: string) {
    void run(async () => {
      if (u) {
        await logout();
        await session();
      }
      await login(user);
      reset(id);
      setMobile(false);
    });
  }
  const alert = error && (
    <div className="error" role="alert">
      {error}
      <button onClick={() => location.reload()}>Reload</button>
    </div>
  );
  if (!s || !u)
    return (
      <div className="login">
        <section>
          <Logo />
          {alert}
          {s && (
            <>
              <h2>Sign in to your workspace</h2>
              {s.demo ? (
                Object.entries(staff).map(([k, v]) => (
                  <button key={k} onClick={() => switchUser(k)}>
                    <Avatar name={v} />
                    {v}
                  </button>
                ))
              ) : (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    let data = new FormData(e.currentTarget);
                    void run(() =>
                      login(
                        String(data.get("username")),
                        String(data.get("password")),
                      ),
                    );
                  }}
                >
                  <input
                    name="username"
                    placeholder="Directory username"
                    required
                  />
                  <input
                    name="password"
                    placeholder="Password"
                    type="password"
                    required
                  />
                  <button className="primary">Sign in</button>
                </form>
              )}
            </>
          )}
        </section>
      </div>
    );
  return (
    <>
      <nav>
        <Logo />
        <span className="navtitle">
          <Files />
          Documents
        </span>
        <div className="fill" />
        {s.demo && (
          <span className="demo">
            {preview ? "Offline demo" : "Demo workspace"}
          </span>
        )}
        <button className="account" onClick={() => open("account")}>
          <Avatar name={name} />
          <span>{name}</span>
          <ChevronsUpDown />
        </button>
      </nav>
      {!modal && alert}
      {note && (
        <div role="status" className="toast">
          <CheckCircle2 />
          {note}
        </div>
      )}
      <main className={mobile && d ? "detailOpen" : ""}>
        <aside>
          <header>
            <h2>Documents</h2>
            <button className="primary" onClick={() => open("new")}>
              <Plus />
              New
            </button>
          </header>
          <label className="search">
            <Search />
            <input
              aria-label="Search documents"
              placeholder="Search documents or text"
              value={q}
              onChange={(e) => search(e.target.value)}
            />
            {q && (
              <button
                className="icon"
                aria-label="Clear search"
                onClick={() => search("")}
              >
                <X />
              </button>
            )}
          </label>
          <div className="filters">
            {filters.map((f) => (
              <button
                className={filter === f ? "active" : ""}
                key={f}
                onClick={() => setFilter(f)}
              >
                {f} <small>{filtered(f).length}</small>
              </button>
            ))}
          </div>
          <div className="rows">
            {rows.map((r) => (
              <button
                className={"row " + (d.id === r.id ? "selected" : "")}
                key={r.id}
                onClick={() => {
                  pick(r.id);
                  setMobile(true);
                }}
              >
                <div>
                  <span className="code">{r.id}</span>
                  <Badge d={r} />
                </div>
                <strong>{r.title}</strong>
                <div>
                  <span>{staff[r.owner]}</span>
                  <span className={late(r) ? "late" : ""}>
                    {late(r) ? "Overdue · " : ""}
                    {fmt(r.due).slice(0, -5)}
                  </span>
                </div>
              </button>
            ))}
            {!rows.length && (
              <div className="empty">
                <Inbox />
                No matching documents
                <button onClick={() => reset()}>Show all</button>
              </div>
            )}
          </div>
          <footer>
            <button
              className="link"
              disabled={busy}
              onClick={() => run(async () => {}, "Register refreshed")}
            >
              <RotateCcw />
              Refresh
            </button>
            <span>{rows.length} documents</span>
          </footer>
        </aside>
        {d ? (
          <div className="workspace">
            <button className="back" onClick={() => setMobile(false)}>
              <ArrowLeft />
              Documents
            </button>
            <div className="summary">
              <div>
                <div className="meta">
                  <span className="code">{d.id}</span>
                  <ChevronRight />
                  {d.department}
                  <Badge d={d} />
                </div>
                <h1>{d.title}</h1>
                <div className="owner">
                  <UserRound />
                  {staff[d.owner]}
                  <i />
                  <span className={late(d) ? "late" : ""}>
                    <CalendarDays />
                    {late(d) ? "Overdue" : "Due"} {fmt(d.due)}
                  </span>
                </div>
              </div>
              <div className="actions">
                {viewingPast === d.id ? (
                  <span>Review the latest version to take action</span>
                ) : mine(d, u) ? (
                  <>
                    <button onClick={() => open("Rejected")}>Reject</button>
                    <button onClick={() => open("Returned")}>
                      <RotateCcw />
                      Return
                    </button>
                    <button
                      className="primary"
                      onClick={() => open("Approved")}
                    >
                      <Check />
                      Approve
                    </button>
                  </>
                ) : d.owner === u && d.status === "Returned" ? (
                  <button className="primary" onClick={() => open("revise")}>
                    <Upload />
                    Submit revision
                  </button>
                ) : null}
              </div>
            </div>
            <Details
              key={d.id + "-" + d.revision + "-" + u}
              d={d}
              staff={staff}
              user={u}
              past={past}
            />
          </div>
        ) : (
          <div className="empty">
            <FileText />
            Choose a different filter or create a document.
          </div>
        )}
      </main>
      {modal === "account" && (
        <Modal
          close={close}
          title={s.demo ? "Switch reviewer or author" : "Your account"}
        >
          {alert}
          {s.demo && (
            <>
              <p>
                {preview
                  ? "Sample workspace. Changes last until you reload the page."
                  : "Local demo accounts share the same document register."}
              </p>
              <div className="people">
                {Object.entries(staff)
                  .sort()
                  .map(([k, v]) => (
                    <button
                      key={k}
                      disabled={busy || k === u}
                      onClick={() => switchUser(k)}
                    >
                      <Avatar name={v} />
                      {v}
                      <div className="fill" />
                      {k === u ? (
                        <Check />
                      ) : d?.owner === k ? (
                        "Author"
                      ) : d && mine(d, k) ? (
                        "Awaiting review"
                      ) : (
                        ""
                      )}
                    </button>
                  ))}
              </div>
            </>
          )}
          <button className="link" onClick={() => run(logout)}>
            <LogOut />
            Sign out
          </button>
        </Modal>
      )}
      {["Approved", "Returned", "Rejected"].includes(modal) && d && (
        <Modal
          title={
            (
              {
                Approved: "Approve document",
                Returned: "Return for revision",
                Rejected: "Reject document",
              } as Record<string, string>
            )[modal]
          }
          close={close}
        >
          {alert}
          <p>
            {d.title} · v{d.versions.length}
          </p>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const comment = String(
                new FormData(e.currentTarget).get("note"),
              ).trim();
              if (!comment && modal !== "Approved")
                return fail("Please give a reason.");
              void run(
                () => decide(d, modal, comment),
                modal === "Approved"
                  ? "Approval recorded"
                  : modal === "Rejected"
                    ? "Document rejected"
                    : "Returned to author",
              );
            }}
          >
            <label>
              {modal === "Approved" ? "Comment (optional)" : "Reason"}
              <textarea
                autoFocus
                name="note"
                maxLength={1000}
                required={modal !== "Approved"}
                rows={4}
              />
            </label>
            <p>
              {modal === "Rejected"
                ? "This ends the review permanently."
                : modal === "Returned"
                  ? "The author can upload a new version. All stages will restart."
                  : "Your decision will be recorded in the approval history."}
            </p>
            <footer>
              <button type="button" onClick={close}>
                Cancel
              </button>
              <button
                className={modal === "Rejected" ? "danger" : "primary"}
                disabled={busy}
              >
                {modal === "Approved"
                  ? "Confirm approval"
                  : modal === "Rejected"
                    ? "Confirm rejection"
                    : "Return to author"}
              </button>
            </footer>
          </form>
        </Modal>
      )}
      {(modal === "new" || modal === "revise") && (
        <Modal
          title={modal === "new" ? "New document" : "Submit revision"}
          close={close}
        >
          {alert}
          <Editor
            s={s}
            existing={modal === "revise" ? d : undefined}
            busy={busy}
            save={(fn) =>
              run(async () => {
                let created = await fn();
                reset(created.id);
                setMobile(true);
              }, "Submitted for review")
            }
          />
        </Modal>
      )}
    </>
  );
}
function Details({
  d,
  staff,
  user,
  past,
}: {
  past: (id: string) => void;
  d: Doc;
  staff: Session["staff"];
  user: string;
}) {
  const [tab, setTab] = useState("Route"),
    [log, setLog] = useState<Entry[]>([]),
    [number, version] = useState(d.versions.length),
    [compare, diff] = useState(false),
    [zoom, size] = useState(100),
    [problem, setProblem] = useState("");
  useEffect(() => {
    past("");
    history(d.id)
      .then(setLog)
      .catch((e) => setProblem(e.message));
  }, [d.id]);
  const file = d.versions[number - 1],
    base = "/api/documents/" + d.id;
  const old = number !== d.versions.length;
  const last = log.at(-1);
  return (
    <div className="body">
      <div className="viewer">
        <div className="tools">
          <FileText />
          <select
            aria-label="Document version"
            value={number}
            onChange={(e) => {
              version(+e.target.value);
              past(+e.target.value === d.versions.length ? "" : d.id);
              diff(false);
            }}
          >
            {d.versions.map((_, i) => (
              <option key={i} value={i + 1}>
                Version {i + 1}
                {i === d.versions.length - 1 ? " · Latest" : ""}
              </option>
            ))}
          </select>
          <div className="fill" />
          {number > 1 && (
            <button
              className={compare ? "active" : ""}
              onClick={() => diff(!compare)}
              title="Compare with previous version"
            >
              <GitCompare />
              <span>{compare ? "Close diff" : "Compare"}</span>
            </button>
          )}
          <div className="zooms">
            <button
              disabled={zoom <= 80}
              aria-label="Zoom out"
              onClick={() => size(zoom - 10)}
            >
              <ZoomOut />
            </button>
            {zoom}%
            <button
              disabled={zoom >= 150}
              aria-label="Zoom in"
              onClick={() => size(zoom + 10)}
            >
              <ZoomIn />
            </button>
          </div>
          <a
            aria-label="Download file"
            title={preview ? "Download preview text" : "Download original file"}
            href={
              preview
                ? "data:text/plain;charset=utf-8," +
                  encodeURIComponent(file.text)
                : base + "/files/" + number
            }
            download={preview ? d.id + ".txt" : file.file}
          >
            <Download />
          </a>
        </div>
        <div className="canvas" key={number + String(compare)}>
          {old && (
            <button
              className="notice"
              onClick={() => {
                version(d.versions.length);
                past("");
                diff(false);
              }}
            >
              Viewing an older version · Return to latest <ArrowUpRight />
            </button>
          )}
          {compare && (
            <div className="notice">
              v{number - 1} → v{number}
              <del>Removed</del>
              <ins>Added</ins>
            </div>
          )}
          <article style={{ fontSize: zoom * 0.16 + "px" }}>
            <div className="letterhead">
              <span>
                <Layers />
                {d.department}
              </span>
              <span>
                {d.id} &nbsp; / &nbsp; V{number}
              </span>
            </div>
            <h2>{d.title}</h2>
            <div className="byline">
              {staff[d.owner]} &nbsp; · &nbsp; {fmt(file.at)}
            </div>
            {compare ? (
              <div className="plain">
                {diffWordsWithSpace(d.versions[number - 2].text, file.text, {
                  maxEditLength: 3000,
                })?.map((part, i) =>
                  part.added ? (
                    <ins key={i}>{part.value}</ins>
                  ) : part.removed ? (
                    <del key={i}>{part.value}</del>
                  ) : (
                    part.value
                  ),
                ) ?? "Too many changes. Inspect versions individually."}
              </div>
            ) : file.file.toLowerCase().endsWith(".xlsx") ? (
              <table>
                <tbody>
                  {file.text.split("\n").map((row, i) => (
                    <tr key={i}>
                      {row.split("\t").map((cell, j) => (
                        <td key={j}>{cell}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              file.text
                .split(/\n\s*\n/)
                .map((line, i) =>
                  /^\d\d\s+/.test(line) && line.length < 90 ? (
                    <h3 key={i}>{line}</h3>
                  ) : (
                    <p key={i}>{line}</p>
                  ),
                )
            )}
          </article>
        </div>
        <div className="viewerFoot">
          <span>{file.file}</span>
          <span>Text preview</span>
        </div>
      </div>
      <div className="panel">
        <div className="tabs">
          <button
            className={tab === "Route" ? "current" : ""}
            onClick={() => setTab("Route")}
          >
            <Route />
            Route
          </button>
          <button
            className={tab === "History" ? "current" : ""}
            onClick={() => setTab("History")}
          >
            <History />
            History
          </button>
        </div>
        <div className="scroll">
          {problem && <p>{problem}</p>}
          {tab === "Route" ? (
            <>
              <div className="progress">
                <strong>Approval route</strong>
                <span>
                  {d.stage} of {d.route.length}
                </span>
              </div>
              <div className="bar">
                {d.route.map((_, i) => (
                  <b
                    key={i}
                    className={
                      i < d.stage ? "done" : i === d.stage ? "ongoing" : ""
                    }
                  />
                ))}
              </div>
              {d.route.map((step, i) => (
                <div
                  key={i}
                  className={"stage " + (i === d.stage ? "present" : "")}
                >
                  <div className="step">
                    Stage {i + 1} ·{" "}
                    {step.length === 1 ? "Individual" : "Parallel"}
                  </div>
                  {step.map((k) => {
                    const yes = i < d.stage || d.votes.includes(k),
                      pending = mine(d, k),
                      acted = last?.actor === k && i === d.stage;
                    return (
                      <div className="person" key={k}>
                        <Avatar name={staff[k] || k} />
                        <div>
                          <strong>
                            {staff[k] || k}
                            {user === k ? " (you)" : ""}
                          </strong>
                          <span
                            className={yes ? "green" : pending ? "gold" : ""}
                          >
                            {yes
                              ? "Approved"
                              : pending
                                ? "Awaiting review"
                                : acted
                                  ? d.status
                                  : d.status === "In review"
                                    ? "Up next"
                                    : "On hold"}
                          </span>
                        </div>
                        <div className="fill" />
                        {yes ? (
                          <CheckCircle2 className="green" />
                        ) : pending ? (
                          <Clock3 className="gold" />
                        ) : (
                          <div className="circle" />
                        )}
                      </div>
                    );
                  })}
                </div>
              ))}
              {last &&
                last.note &&
                ["Approved", "Returned", "Rejected"].includes(last.action) && (
                  <div className="quote">
                    <div className="step">Latest comment</div>
                    <p>{last.note}</p>
                    {staff[last.actor]} · {moment(last.at)}
                  </div>
                )}
            </>
          ) : (
            <div className="timeline">
              {log
                .slice()
                .reverse()
                .map((e, i) => (
                  <div key={i}>
                    <strong>
                      {e.action} · v{e.version}
                    </strong>
                    <p>{staff[e.actor] || e.actor}</p>
                    {e.note && <p>{e.note}</p>}
                    <small>{moment(e.at)} ALMT</small>
                  </div>
                ))}
            </div>
          )}
        </div>
        {preview ? (
          <button className="report" onClick={() => window.print()}>
            <FileDown />
            Print history
          </button>
        ) : (
          <a className="report" href={base + "/audit.pdf"}>
            <FileDown />
            Export history PDF
          </a>
        )}
      </div>
      <div className="print">
        <h1>
          {d.id} · {d.title}
        </h1>
        <h2>Approval history</h2>
        {log.map((e, i) => (
          <p key={i}>
            {e.at} · {staff[e.actor]} · {e.action} v{e.version}
            <br />
            {e.note}
          </p>
        ))}
      </div>
    </div>
  );
}
function Editor({
  s,
  existing,
  busy,
  save,
}: {
  s: Session;
  existing?: Doc;
  busy: boolean;
  save: (fn: () => Promise<Doc>) => void;
}) {
  const [route, setRoute] = useState<string[][]>(existing?.route || [[]]);
  const people = Object.keys(s.staff)
    .filter((k) => k !== s.user)
    .sort();
  function send(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const meta = {
      title: existing?.title || String(data.get("title")).trim(),
      department: existing?.department || String(data.get("department")).trim(),
      due: String(data.get("due")),
      route,
    };
    save(async () => {
      if (
        !meta.title ||
        !meta.department ||
        (preview && !String(data.get("text")).trim())
      )
        throw Error("Complete all fields.");
      return submit(
        meta,
        data.get("file") as File | null,
        String(data.get("text")),
        existing,
      );
    });
  }
  return (
    <form onSubmit={send}>
      {existing ? (
        <strong>
          {existing.title} · v{existing.versions.length + 1}
        </strong>
      ) : (
        <>
          <label>
            Document title
            <input name="title" maxLength={120} required autoFocus />
          </label>
          <label>
            Department
            <input name="department" required maxLength={60} />
          </label>
        </>
      )}
      <label>
        Review deadline
        <input
          name="due"
          type="date"
          required
          min={date()}
          defaultValue={
            existing && existing.due >= date() ? existing.due : date(7)
          }
        />
      </label>
      {preview ? (
        <label>
          Document text · offline demo
          <textarea
            rows={4}
            name="text"
            required
            maxLength={20000}
            defaultValue={existing?.versions.at(-1)?.text}
          />
        </label>
      ) : (
        <label>
          File · PDF, DOCX or XLSX, up to 8 MB
          <input type="file" name="file" required accept=".pdf,.docx,.xlsx" />
        </label>
      )}
      {existing ? (
        <p>All approval stages will restart.</p>
      ) : (
        <div>
          <strong>Approval route</strong>
          <p>
            Reviewers in the same stage approve in parallel. Every reviewer must
            sign off.
          </p>
          {route.map((step, i) => (
            <fieldset key={i}>
              <legend>Stage {i + 1}</legend>
              {people.map((k) => (
                <label key={k}>
                  <input
                    type="checkbox"
                    checked={step.includes(k)}
                    disabled={route.flat().includes(k) && !step.includes(k)}
                    onChange={() =>
                      setRoute(
                        route.map((row, j) =>
                          i !== j
                            ? row
                            : step.includes(k)
                              ? row.filter((x) => x !== k)
                              : [...row, k],
                        ),
                      )
                    }
                  />
                  {s.staff[k]}
                </label>
              ))}
              {route.length > 1 && (
                <button
                  type="button"
                  className="link"
                  onClick={() => setRoute(route.filter((_, j) => j !== i))}
                >
                  Remove
                </button>
              )}
            </fieldset>
          ))}
          <button
            type="button"
            className="link"
            disabled={
              route.flat().length === people.length ||
              route.some((a) => !a.length) ||
              route.length === 12
            }
            onClick={() => setRoute([...route, []])}
          >
            <Plus />
            Add stage
          </button>
        </div>
      )}
      <button
        className="primary"
        disabled={busy || route.some((row) => !row.length)}
      >
        Submit for review
        <ArrowUpRight />
      </button>
    </form>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
