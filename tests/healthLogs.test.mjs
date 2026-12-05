import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import vm from "node:vm";
import ts from "typescript";
import { createClient } from "@supabase/supabase-js";

function loadModule(relativePath, imports, window) {
  const source = fs.readFileSync(
    path.join(process.cwd(), relativePath),
    "utf8",
  );
  const code = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      jsx: ts.JsxEmit.ReactJSX,
    },
  }).outputText;
  const exports = {};
  vm.runInNewContext(code, {
    exports,
    require: (name) => {
      if (!(name in imports)) throw new Error(`Unexpected import: ${name}`);
      return imports[name];
    },
    window,
    crypto: globalThis.crypto,
    JSON,
    Error,
  });
  return exports;
}

function setup() {
  const local = new Map();
  const rows = new Map();
  const requests = [];
  let denyWrites = false;
  let conflictOnce = false;
  const window = {
    localStorage: {
      getItem: (key) => local.get(key) ?? null,
      setItem: (key, value) => local.set(key, value),
    },
  };

  function from(table) {
    assert.equal(table, "health_logs");
    const query = {
      action: "select",
      filters: [],
      payload: null,
      options: null,
    };
    const builder = {
      select(columns, options) {
        query.columns = columns;
        query.selectOptions = options;
        return builder;
      },
      insert(payload) {
        query.action = "insert";
        query.payload = payload;
        return builder;
      },
      upsert(payload, options) {
        query.action = "upsert";
        query.payload = payload;
        query.options = options;
        return builder;
      },
      update(payload) {
        query.action = "update";
        query.payload = payload;
        return builder;
      },
      delete() {
        query.action = "delete";
        return builder;
      },
      eq(column, value) {
        query.filters.push([column, value]);
        return builder;
      },
      order() {
        return builder;
      },
      range(start, end) {
        query.range = [start, end];
        return builder;
      },
      single() {
        return execute(true);
      },
      maybeSingle() {
        return execute(true);
      },
      then(resolve, reject) {
        return execute(false).then(resolve, reject);
      },
    };

    async function execute(single) {
      requests.push(structuredClone(query));
      if (denyWrites && query.action !== "select")
        return { data: null, error: { code: "42501" } };
      if (query.action === "insert" || query.action === "upsert") {
        const row = structuredClone(query.payload);
        if (rows.has(row.id)) {
          if (query.action === "insert" || !query.options.ignoreDuplicates) {
            return { data: null, error: { code: "23505" } };
          }
          return { data: null, error: null };
        }
        rows.set(row.id, row);
        return { data: single ? structuredClone(row) : null, error: null };
      }

      if (conflictOnce && query.action === "update") {
        conflictOnce = false;
        const target = rows.get(query.filters.find(([key]) => key === "id")[1]);
        target.advice[1].completed = true;
      }
      const selected = [...rows.values()].filter((row) =>
        query.filters.every(([key, value]) =>
          key === "advice"
            ? JSON.stringify(row[key]) === value
            : row[key] === value,
        ),
      );
      if (query.action === "update") {
        selected.forEach((row) =>
          Object.assign(row, structuredClone(query.payload)),
        );
      } else if (query.action === "delete") {
        selected.forEach((row) => rows.delete(row.id));
      }
      const count = selected.length;
      const result = query.range
        ? selected.slice(query.range[0], query.range[1] + 1)
        : selected;
      return {
        data: single
          ? structuredClone(result[0] ?? null)
          : structuredClone(result),
        error: null,
        count,
      };
    }

    return builder;
  }

  const validation = loadModule(
    path.join("src", "lib", "validation.ts"),
    {},
    window,
  );
  const localStorage = loadModule(
    path.join("src", "lib", "healthStorage.ts"),
    {
      "@/lib/validation": validation,
    },
    window,
  );
  const service = loadModule(
    path.join("src", "lib", "supabase", "healthLogs.ts"),
    {
      "@/lib/healthStorage": localStorage,
      "@/lib/supabase/browser": {
        createBrowserSupabaseClient: () => ({ from }),
      },
      "@/lib/validation": validation,
    },
    window,
  );
  return {
    service,
    rows,
    requests,
    local,
    denyWrites: () => {
      denyWrites = true;
    },
    conflictOnce: () => {
      conflictOnce = true;
    },
  };
}

function pending(id) {
  return {
    id,
    symptoms: "example",
    discomfort: 2,
    createdAt: "2026-01-01T00:00:00Z",
    advice: [],
    adviceStatus: "pending",
  };
}

test("inserta una fila pendiente y guarda consejos y cambios solo en esa fila", async () => {
  const { service, rows, requests, conflictOnce } = setup();
  await service.insertHealthLog("user-a", pending("log-a"));
  await service.insertHealthLog("user-a", pending("log-b"));
  assert.deepEqual(rows.get("log-a").advice, []);
  assert.equal(rows.get("log-a").advice_status, "pending");

  const advice = [
    { id: "a", text: "First", completed: false, unable: false },
    { id: "b", text: "Second", completed: false, unable: false },
  ];
  await service.updateHealthLogAdvice("user-a", "log-a", () => ({
    advice,
    adviceStatus: "ready",
  }));
  assert.deepEqual(rows.get("log-a").advice, advice);
  assert.equal(rows.get("log-a").advice_status, "ready");
  conflictOnce();
  await service.updateHealthLogAdvice("user-a", "log-a", (log) => ({
    adviceStatus: log.adviceStatus,
    advice: log.advice.map((item) =>
      item.id === "a" ? { ...item, unable: true, completed: false } : item,
    ),
  }));
  assert.equal(rows.get("log-a").advice[0].unable, true);
  assert.equal(rows.get("log-a").advice[1].completed, true);
  assert.deepEqual(rows.get("log-b").advice, []);
  assert.ok(
    requests
      .filter((request) => request.action === "update")
      .every(
        (request) =>
          request.filters.some(
            ([column, value]) => column === "id" && value === "log-a",
          ) &&
          request.filters.some(
            ([column, value]) => column === "user_id" && value === "user-a",
          ),
      ),
  );
});

test("conserva el registro fallido y comunica errores de escritura o RLS", async () => {
  const { service, rows, denyWrites } = setup();
  await service.insertHealthLog("user-a", pending("log-a"));
  await service.updateHealthLogAdvice("user-a", "log-a", (log) => ({
    advice: log.advice,
    adviceStatus: "failed",
  }));
  assert.equal(rows.get("log-a").advice_status, "failed");
  assert.deepEqual(rows.get("log-a").advice, []);
  denyWrites();
  await assert.rejects(
    service.updateHealthLogAdvice("user-a", "log-a", (log) => ({
      advice: log.advice,
      adviceStatus: "pending",
    })),
    /No se pudieron guardar/,
  );
  assert.equal(rows.get("log-a").advice_status, "failed");
});

test("migra sin reemplazar filas, conserva nulos e ignora el historial sin cuenta", async () => {
  const { service, local, rows } = setup();
  const legacy = { ...pending("old"), discomfort: undefined };
  local.set(
    "pausa.health-logs.v1.user-a",
    JSON.stringify([legacy, pending("existing")]),
  );
  local.set("pausa.health-logs.v1", "unassigned");
  const existing = {
    id: "existing",
    user_id: "user-a",
    symptoms: "server",
    discomfort: 1,
    note: null,
    advice: [],
    advice_status: "ready",
    created_at: "2026-01-01T00:00:00Z",
  };
  rows.set(existing.id, existing);
  await service.migrateLocalHealthLogs("user-a");
  assert.equal(rows.get("old").discomfort, null);
  assert.equal(rows.get("existing").symptoms, "server");
  assert.equal(local.get("pausa.health-logs.v1"), "unassigned");
  assert.ok(local.has("pausa.health-logs.v1.user-a"));
  rows.delete("old");
  await service.migrateLocalHealthLogs("user-a");
  assert.equal(rows.has("old"), false);
});

test("no marca una migración fallida y deja el historial original intacto", async () => {
  const { service, local, denyWrites } = setup();
  const original = JSON.stringify([pending("old")]);
  local.set("pausa.health-logs.v1.user-a", original);
  denyWrites();
  await assert.rejects(
    service.migrateLocalHealthLogs("user-a"),
    /No se pudo migrar/,
  );
  assert.equal(local.get("pausa.health-logs.v1.user-a"), original);
  assert.equal(
    local.has("pausa.health-logs.supabase-migrated.v1.user-a"),
    false,
  );
});

test("no considera migrada una fila cuyo ID pertenece a otra cuenta", async () => {
  const { service, local, rows } = setup();
  local.set(
    "pausa.health-logs.v1.user-a",
    JSON.stringify([pending("shared-id")]),
  );
  rows.set("shared-id", { id: "shared-id", user_id: "user-b" });
  await assert.rejects(service.migrateLocalHealthLogs("user-a"), /verificar/);
  assert.equal(
    local.has("pausa.health-logs.supabase-migrated.v1.user-a"),
    false,
  );
});

test("el cliente Supabase envía el filtro JSONB y los filtros de propietario e ID", async () => {
  const advice = [{ id: "a", text: "First", completed: false, unable: false }];
  const row = {
    id: "log-a",
    user_id: "user-a",
    symptoms: "example",
    discomfort: 1,
    note: null,
    advice,
    advice_status: "ready",
    created_at: "2026-01-01T00:00:00Z",
  };
  const requests = [];
  const client = createClient("https://example.invalid", "public-test-key", {
    auth: { persistSession: false, autoRefreshToken: false },
    global: {
      fetch: async (url, options) => {
        requests.push({ url: new URL(url), options });
        const response =
          options.method === "PATCH"
            ? { ...row, ...JSON.parse(options.body) }
            : row;
        return new Response(JSON.stringify(response), {
          status: 200,
          headers: { "content-type": "application/json" },
        });
      },
    },
  });
  const window = {};
  const validation = loadModule(
    path.join("src", "lib", "validation.ts"),
    {},
    window,
  );
  const storage = loadModule(
    path.join("src", "lib", "healthStorage.ts"),
    {
      "@/lib/validation": validation,
    },
    window,
  );
  const service = loadModule(
    path.join("src", "lib", "supabase", "healthLogs.ts"),
    {
      "@/lib/healthStorage": storage,
      "@/lib/supabase/browser": { createBrowserSupabaseClient: () => client },
      "@/lib/validation": validation,
    },
    window,
  );
  await service.updateHealthLogAdvice("user-a", "log-a", (log) => ({
    adviceStatus: log.adviceStatus,
    advice: log.advice.map((item) => ({ ...item, completed: true })),
  }));
  const patch = requests.find((request) => request.options.method === "PATCH");
  assert.ok(patch);
  assert.equal(patch.url.searchParams.get("user_id"), "eq.user-a");
  assert.equal(patch.url.searchParams.get("id"), "eq.log-a");
  assert.equal(
    patch.url.searchParams.get("advice"),
    `eq.${JSON.stringify(advice)}`,
  );
  assert.equal(JSON.parse(patch.options.body).advice[0].completed, true);
});

test("el formulario espera la inserción antes de Groq y guarda el resultado o el fallo", async () => {
  for (const fail of [false, true]) {
    const calls = [];
    const formComponent = () => null;
    const element = (type, props) => ({ type, props });
    const hooks = {
      logs: [],
      isHydrated: true,
      storageError: null,
      activeAdviceIds: new Set(),
      addLog: async () => {
        calls.push("insert");
        return "new-id";
      },
      setAdvicePending: async () => {
        calls.push("pending");
        return true;
      },
      setAdvice: async (id, advice) => {
        calls.push(`ready:${id}:${advice.length}`);
      },
      markAdviceFailed: async (id) => {
        calls.push(`failed:${id}`);
      },
    };
    const imports = {
      "react/jsx-runtime": {
        jsx: element,
        jsxs: element,
        Fragment: "fragment",
      },
      react: {
        useEffect() {},
        useRef: () => ({ current: null }),
        useState: (value) => [value, () => {}],
      },
      "next/link": { default: () => null },
      "lucide-react": { Info: () => null },
      "@/components/AdviceChecklist": { default: () => null },
      "@/components/DeleteConfirmModal": { default: () => null },
      "@/components/HealthLogCard": { default: () => null },
      "@/components/SessionControls": { default: () => null },
      "@/components/SymptomForm": { default: formComponent },
      "@/hooks/useHealthLogs": { useHealthLogs: () => hooks },
      "@/lib/advice": {
        requestAdvice: async () => {
          calls.push("groq");
          if (fail) throw new Error("unavailable");
          return ["one", "two", "three"];
        },
      },
    };
    const dashboard = loadModule(
      path.join("src", "components", "HealthDashboard.tsx"),
      imports,
      {},
    );
    function findForm(node) {
      if (!node || typeof node !== "object") return null;
      if (Array.isArray(node)) {
        for (const child of node) {
          const found = findForm(child);
          if (found) return found;
        }
        return null;
      }
      if (node.type === formComponent) return node;
      return findForm(node.props?.children);
    }
    const form = findForm(dashboard.default({ userId: "user-a" }));
    assert.ok(form);
    await form.props.onSubmit({ symptoms: "example", discomfort: 1 });
    assert.deepEqual(
      calls,
      fail
        ? ["insert", "pending", "groq", "failed:new-id"]
        : ["insert", "pending", "groq", "ready:new-id:3"],
    );
  }
});
