import samples from "../../src/main/resources/samples.json";
declare const __PREVIEW__: boolean;
export const preview = __PREVIEW__;
export type Version = { file: string; text: string; at: string };
export type Entry = {
  actor: string;
  action: string;
  note: string;
  at: string;
  version: number;
};
export type Meta = {
  title: string;
  department: string;
  due: string;
  route: string[][];
};
export type Doc = Meta & {
  id: string;
  owner: string;
  revision: number;
  status: string;
  stage: number;
  votes: string[];
  versions: Version[];
};
export type Session = {
  user: string;
  staff: Record<string, string>;
  demo: boolean;
  token: string;
};
export const date = (days = 0) =>
  new Date(Date.now() + 86400000 * days + 18000000).toISOString().slice(0, 10);
export const mine = (d: Doc, u: string) =>
  d.status === "In review" &&
  d.route[d.stage]?.includes(u) &&
  !d.votes.includes(u);
export const late = (d: Doc) =>
  ["Returned", "In review"].includes(d.status) && d.due < date();
const path = (id: string) => "/api/documents/" + id;
const now = (hours = 0) => new Date(Date.now() - 3600000 * hours).toISOString();
const events = new Map<string, Entry[]>();
let demoUser = "mira";
function record(
  d: Doc,
  actor: string,
  action: string,
  note: string,
  at = now(),
) {
  const log = events.get(d.id) || [];
  log.push({ actor, action, note, at, version: d.versions.length });
  events.set(d.id, log);
  d.revision = log.length;
}
function initial(): Doc[] {
  return samples.map((s) => {
    const d: Doc = {
      ...s,
      revision: 0,
      stage: 0,
      status: "In review",
      votes: [],
      versions: [],
      due: date(s.days),
    };
    const file = s.id + ".pdf";
    if (s.previous) {
      d.versions.push({
        file,
        text: s.text.replace(s.before, s.previous),
        at: now(120),
      });
      record(d, s.owner, "Submitted", file, now(120));
      record(
        d,
        "arman",
        "Returned",
        "Please shorten the transfer notification window.",
        now(96),
      );
    }
    d.versions.push({ file, text: s.text, at: now(72) });
    record(d, s.owner, s.previous ? "Resubmitted" : "Submitted", file, now(72));
    if (s.previous) {
      record(d, "arman", "Approved", "Updated deadline confirmed.", now(2));
      d.stage = 1;
    }
    if (s.id === "OPS-019") {
      d.status = "Returned";
      record(
        d,
        "arman",
        "Returned",
        "Add the weekend escalation procedure.",
        now(1),
      );
    }
    if (s.id === "IT-031") {
      d.status = "Approved";
      d.stage = 1;
      record(d, "mira", "Approved", "", now(24));
    }
    return d;
  });
}
const docs = preview ? initial() : [];
let token = "";
async function request(url: string, body?: BodyInit): Promise<any> {
  const r = await fetch(
    url,
    body ? { method: "POST", headers: { "X-CSRF-TOKEN": token }, body } : {},
  );
  if (!r.ok)
    throw Error(
      (await r.json().catch(() => null))?.message ||
        (r.status === 401
          ? "Sign in again or check your credentials."
          : "Request failed. Refresh and try again."),
    );
  return r.status === 204 ? null : r.json();
}
export async function session(): Promise<Session> {
  if (preview)
    return {
      user: demoUser,
      token: "",
      demo: true,
      staff: {
        mira: "Mira Sapar",
        dana: "Dana Ilyas",
        timur: "Timur Omarov",
        arman: "Arman Lee",
        aliya: "Aliya Bek",
      },
    };
  const s = await request("/session");
  token = s.token;
  return s;
}
export async function login(user: string, password = "demo") {
  if (preview) {
    demoUser = user;
    return;
  }
  await request("/login", new URLSearchParams({ username: user, password }));
}
export async function logout() {
  if (preview) demoUser = "";
  else await request("/logout", new URLSearchParams());
}
export async function list(): Promise<Doc[]> {
  return preview
    ? structuredClone(
        docs.filter(
          (d) => d.owner === demoUser || d.route.flat().includes(demoUser),
        ),
      )
    : request("/api/documents");
}
export async function history(id: string): Promise<Entry[]> {
  return preview ? [...(events.get(id) || [])] : request(path(id) + "/events");
}
export async function decide(d: Doc, action: string, note: string) {
  if (!preview)
    return request(
      path(d.id) + "/decisions",
      new Blob([JSON.stringify({ revision: d.revision, action, note })], {
        type: "application/json",
      }),
    );
  const item = docs.find((x) => x.id === d.id)!;
  if (!mine(item, demoUser)) throw Error("No pending review");
  if (action === "Approved") {
    item.votes.push(demoUser);
    if (item.votes.length === item.route[item.stage].length) {
      item.votes = [];
      item.stage++;
      if (item.stage === item.route.length) item.status = action;
    }
  } else item.status = action;
  record(item, demoUser, action, note);
}
export async function submit(
  meta: Meta,
  file: File | null,
  text: string,
  existing?: Doc,
): Promise<Doc> {
  if (preview) {
    const item: Doc = existing
      ? docs.find((x) => x.id === existing.id)!
      : {
          ...meta,
          id: "DOC-" + (100 + docs.length),
          owner: demoUser,
          stage: 0,
          revision: 0,
          status: "In review",
          votes: [],
          versions: [],
        };
    if (!existing) docs.unshift(item);
    Object.assign(item, {
      status: "In review",
      votes: [],
      stage: 0,
      due: meta.due,
    });
    item.versions.push({ text, file: item.id + ".txt", at: now() });
    record(
      item,
      demoUser,
      existing ? "Resubmitted" : "Submitted",
      item.id + ".txt",
    );
    return item;
  }
  const form = new FormData();
  form.append("file", file!);
  if (existing) {
    form.append("revision", String(existing.revision));
    form.append("due", meta.due);
    return request(path(existing.id) + "/versions", form);
  }
  form.append(
    "metadata",
    new Blob([JSON.stringify(meta)], { type: "application/json" }),
  );
  return request("/api/documents", form);
}
