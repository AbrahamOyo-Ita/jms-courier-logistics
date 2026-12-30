import * as React from "react";

import {
  isRef,
  operationAnchor,
  resolveRef,
  type MediaTypeObject,
  type OpenApiDocument,
  type OperationEntry,
  type ParameterObject,
  type ResponseObject,
  type SchemaObject,
} from "@/lib/developers/openapi";
import { cn } from "@/lib/utils";
import { CodeBlock, CopyButton } from "@/components/marketing/business/code-tabs";
import { MethodBadge } from "@/components/marketing/business/method-badge";

/**
 * Server-rendered OpenAPI reference (no third-party viewer). Renders operations with
 * their parameters, request and response schemas and examples, plus a schema index.
 */

export const schemaAnchor = (name: string) => `schema-${name.toLowerCase()}`;
const refName = (ref: string) => ref.split("/").pop() ?? ref;

/** Inline `code` spans and **bold** from the spec's short Markdown descriptions. */
export function InlineMd({ text }: { text: string }) {
  const parts = text.split(/(`[^`]+`|\*\*[^*]+\*\*)/g).filter(Boolean);
  return (
    <>
      {parts.map((p, i) =>
        p.startsWith("`") ? (
          <code key={i} className="rounded bg-slate-100 px-1 py-0.5 font-mono text-[0.85em] text-slate-900">
            {p.slice(1, -1)}
          </code>
        ) : p.startsWith("**") ? (
          <strong key={i} className="font-semibold text-slate-900">
            {p.slice(2, -2)}
          </strong>
        ) : (
          <React.Fragment key={i}>{p}</React.Fragment>
        ),
      )}
    </>
  );
}

function TypeLabel({ schema }: { schema: SchemaObject }) {
  if (schema.$ref) {
    const name = refName(schema.$ref);
    return (
      <a
        href={`#${schemaAnchor(name)}`}
        className="font-mono text-sm font-semibold text-blue-700 transition-colors hover:text-slate-900"
      >
        {name}
      </a>
    );
  }
  if (schema.type === "array" && schema.items) {
    return (
      <span className="font-mono text-sm text-slate-900">
        <TypeLabel schema={schema.items} />
        []
      </span>
    );
  }
  const t = Array.isArray(schema.type) ? schema.type.join(" | ") : (schema.type ?? "any");
  return (
    <span className="font-mono text-sm text-slate-900">
      {t}
      {schema.format ? <span className="text-slate-600"> ({schema.format})</span> : null}
    </span>
  );
}

function constraints(s: SchemaObject): string[] {
  const out: string[] = [];
  if (s.pattern) out.push(`pattern ${s.pattern}`);
  if (s.minimum !== undefined) out.push(`≥ ${s.minimum}`);
  if (s.exclusiveMinimum !== undefined) out.push(`> ${s.exclusiveMinimum}`);
  if (s.maximum !== undefined) out.push(`≤ ${s.maximum}`);
  if (s.minLength !== undefined) out.push(`min length ${s.minLength}`);
  if (s.maxLength !== undefined) out.push(`max length ${s.maxLength}`);
  if (s.minItems !== undefined) out.push(`at least ${s.minItems}`);
  if (s.default !== undefined) out.push(`default ${JSON.stringify(s.default)}`);
  return out;
}

function SchemaMeta({ schema }: { schema: SchemaObject }) {
  const c = constraints(schema);
  const items = schema.type === "array" ? schema.items : undefined;
  const values = schema.enum ?? items?.enum;
  return (
    <>
      {schema.description ? (
        <p className="text-sm leading-relaxed text-slate-600">
          <InlineMd text={schema.description} />
        </p>
      ) : null}
      {values ? (
        <p className="flex flex-wrap gap-1 text-sm text-slate-600">
          <span>One of:</span>
          {values.map((v) => (
            <code key={String(v)} className="rounded bg-slate-100 px-1 font-mono text-xs text-slate-900">
              {String(v)}
            </code>
          ))}
        </p>
      ) : null}
      {c.length ? <p className="font-mono text-xs break-all text-slate-600">{c.join(" · ")}</p> : null}
    </>
  );
}

/** Property list for an object schema (one level; nested $refs link to the schema index). */
export function SchemaFields({ doc, schema }: { doc: OpenApiDocument; schema: SchemaObject }) {
  const resolved = schema.$ref ? (resolveRef<SchemaObject>(doc, schema.$ref) ?? schema) : schema;
  const props = resolved.properties;
  if (!props) {
    return (
      <div className="flex flex-col gap-1 rounded-2xl border border-slate-100 bg-white p-4">
        <TypeLabel schema={schema} />
        <SchemaMeta schema={resolved} />
      </div>
    );
  }
  const required = new Set(resolved.required ?? []);
  return (
    <dl className="divide-y divide-slate-100 rounded-2xl border border-slate-100 bg-white">
      {Object.entries(props).map(([name, prop]) => (
        <div
          key={name}
          className="grid grid-cols-[minmax(0,1fr)] gap-1 p-4 sm:grid-cols-[minmax(0,200px)_minmax(0,1fr)] sm:gap-4"
        >
          <dt className="flex flex-col gap-1">
            <code className="font-mono text-sm font-semibold break-all text-slate-900">{name}</code>
            {required.has(name) ? (
              <span className="text-xs font-semibold text-[#a51b1b]">required</span>
            ) : (
              <span className="text-xs text-slate-600">optional</span>
            )}
          </dt>
          <dd className="flex min-w-0 flex-col gap-1">
            <TypeLabel schema={prop} />
            <SchemaMeta schema={prop} />
            {prop.type === "object" && prop.properties ? (
              <p className="text-sm text-slate-600">
                Fields:{" "}
                {Object.keys(prop.properties).map((k, i) => (
                  <React.Fragment key={k}>
                    {i ? ", " : ""}
                    <code className="font-mono text-xs text-slate-900">{k}</code>
                  </React.Fragment>
                ))}
              </p>
            ) : null}
          </dd>
        </div>
      ))}
    </dl>
  );
}

function Example({ value, label }: { value: unknown; label: string }) {
  const text = JSON.stringify(value, null, 2);
  return (
    <div className="relative min-w-0 overflow-hidden rounded-3xl bg-navy-950">
      <CopyButton text={text} label={`Copy ${label}`} />
      <CodeBlock language="json" code={text} className="max-h-[420px]" />
    </div>
  );
}

function H4({ children }: { children: React.ReactNode }) {
  return <h4 className="font-display text-base font-bold text-slate-900">{children}</h4>;
}

function Body({ doc, media, label }: { doc: OpenApiDocument; media: MediaTypeObject; label: string }) {
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-4 xl:grid-cols-2">
      <SchemaFields doc={doc} schema={media.schema} />
      {media.example !== undefined ? <Example value={media.example} label={label} /> : null}
    </div>
  );
}

export function OperationArticle({ doc, entry }: { doc: OpenApiDocument; entry: OperationEntry }) {
  const { op, method, path } = entry;
  const params = (op.parameters ?? [])
    .map((p) => (isRef(p) ? resolveRef<ParameterObject>(doc, p.$ref) : p))
    .filter((p): p is ParameterObject => Boolean(p));
  const body = op.requestBody?.content["application/json"];
  const id = operationAnchor(op.operationId);
  return (
    <article
      id={id}
      aria-labelledby={`${id}-title`}
      className="flex scroll-mt-28 flex-col gap-6 border-t border-slate-100 pt-10 first:border-0 first:pt-0"
    >
      <div className="flex flex-col gap-3">
        <h3 id={`${id}-title`} className="font-display text-2xl font-bold text-slate-900">
          {op.summary}
        </h3>
        <p className="flex flex-wrap items-center gap-2">
          <MethodBadge method={method} />
          <code className="font-mono text-sm break-all text-slate-900">{path}</code>
          <span className="font-mono text-xs text-slate-600">operationId: {op.operationId}</span>
        </p>
        {op.description ? (
          <p className="max-w-3xl leading-relaxed text-slate-600">
            <InlineMd text={op.description} />
          </p>
        ) : null}
      </div>

      {params.length ? (
        <div className="flex flex-col gap-3">
          <H4>Parameters</H4>
          <dl className="divide-y divide-slate-100 rounded-2xl border border-slate-100 bg-white">
            {params.map((p) => (
              <div
                key={`${p.in}-${p.name}`}
                className="grid grid-cols-[minmax(0,1fr)] gap-1 p-4 sm:grid-cols-[minmax(0,200px)_minmax(0,1fr)] sm:gap-4"
              >
                <dt className="flex flex-col gap-1">
                  <code className="font-mono text-sm font-semibold break-all text-slate-900">{p.name}</code>
                  <span className="text-xs text-slate-600">
                    {p.in}
                    {p.required ? <span className="font-semibold text-[#a51b1b]"> · required</span> : null}
                  </span>
                </dt>
                <dd className="flex min-w-0 flex-col gap-1">
                  <TypeLabel schema={p.schema} />
                  {p.description ? (
                    <p className="text-sm text-slate-600">
                      <InlineMd text={p.description} />
                    </p>
                  ) : null}
                  {p.example !== undefined ? (
                    <p className="text-sm text-slate-600">
                      Example: <code className="font-mono text-xs text-slate-900">{String(p.example)}</code>
                    </p>
                  ) : null}
                </dd>
              </div>
            ))}
          </dl>
        </div>
      ) : null}

      {body ? (
        <div className="flex flex-col gap-3">
          <H4>Request body{op.requestBody?.required ? "" : " (optional)"}</H4>
          <Body doc={doc} media={body} label={`${op.summary} request example`} />
        </div>
      ) : null}

      <div className="flex flex-col gap-3">
        <H4>Responses</H4>
        <ul className="flex flex-col gap-4">
          {Object.entries(op.responses).map(([status, r]) => {
            const res = isRef(r) ? resolveRef<ResponseObject>(doc, r.$ref) : r;
            if (!res) return null;
            const [type, media] = Object.entries(res.content ?? {})[0] ?? [];
            const ok = status.startsWith("2");
            return (
              <li key={status} className="flex flex-col gap-3">
                <p className="flex flex-wrap items-center gap-2">
                  <span
                    className={cn(
                      "rounded-md px-2 py-0.5 font-mono text-xs font-bold",
                      ok ? "bg-[#e3f6ea] text-[#0f6b32]" : "bg-[#fff1dc] text-[#7a4300]",
                    )}
                  >
                    {status}
                  </span>
                  <span className="text-slate-700">{res.description}</span>
                  {type && type !== "application/json" ? (
                    <code className="font-mono text-xs text-slate-600">{type}</code>
                  ) : null}
                  {isRef(r) ? (
                    <span className="text-sm text-slate-600">
                      (<TypeLabel schema={{ $ref: "#/components/schemas/Error" }} />)
                    </span>
                  ) : null}
                </p>
                {ok && media && type === "application/json" ? (
                  <Body doc={doc} media={media} label={`${status} response example`} />
                ) : null}
              </li>
            );
          })}
        </ul>
      </div>
    </article>
  );
}

/** Index of component schemas, each with its fields. */
export function SchemaIndex({ doc }: { doc: OpenApiDocument }) {
  return (
    <div className="flex flex-col gap-10">
      {Object.entries(doc.components.schemas).map(([name, schema]) => (
        <article
          key={name}
          id={schemaAnchor(name)}
          aria-labelledby={`${schemaAnchor(name)}-title`}
          className="flex scroll-mt-28 flex-col gap-3"
        >
          <h3 id={`${schemaAnchor(name)}-title`} className="font-mono text-lg font-bold text-slate-900">
            {name}
          </h3>
          <SchemaFields doc={doc} schema={schema} />
        </article>
      ))}
    </div>
  );
}
