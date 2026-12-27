import { act, type ReactElement } from "react";
import { createRoot, type Root } from "react-dom/client";

// Real DOM tests: React renders into jsdom, so clicks, typing and timers behave as in a browser.
// Use with `// @vitest-environment jsdom` at the top of the test file. Fetch is always stubbed by the test.
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

export type Mounted = { container: HTMLElement; root: Root; unmount: () => Promise<void> };

export async function mount(element: ReactElement): Promise<Mounted> {
  const container = document.createElement("div");
  document.body.appendChild(container);
  const root = createRoot(container);
  await act(async () => { root.render(element); });
  return {
    container, root,
    unmount: async () => { await act(async () => { root.unmount(); }); container.remove(); },
  };
}

/** Lets pending promises and zero-delay timers finish inside act. */
export async function flush(times = 5) {
  for (let i = 0; i < times; i++) await act(async () => { await new Promise((resolve) => setTimeout(resolve, 0)); });
}

export async function click(node: Element | null) {
  if (!node) throw new Error("click: element not found");
  await act(async () => { node.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true })); });
}

const setters = {
  input: Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!,
  textarea: Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value")!.set!,
  select: Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, "value")!.set!,
};

/** Sets the value of an input, textarea or select the way a user would, so React sees the change. */
export async function type(node: Element | null, value: string) {
  if (!node) throw new Error("type: element not found");
  const tag = node.tagName.toLowerCase() as keyof typeof setters;
  await act(async () => {
    setters[tag].call(node, value);
    node.dispatchEvent(new Event(tag === "select" ? "change" : "input", { bubbles: true }));
  });
}

export async function check(node: Element | null, checked: boolean) {
  if (!node) throw new Error("check: element not found");
  const input = node as HTMLInputElement;
  if (input.checked === checked) return;
  await click(input);
}

export async function submit(form: Element | null) {
  if (!form) throw new Error("submit: form not found");
  await act(async () => { form.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true })); });
}

export const text = (container: ParentNode) => container.textContent ?? "";
export const byText = (container: ParentNode, selector: string, needle: string) =>
  [...container.querySelectorAll(selector)].find((node) => (node.textContent ?? "").includes(needle)) ?? null;

export type Call = { url: string; method: string; body: unknown };

/** A fetch stub: routes are [method, url-prefix-or-regexp] -> JSON body or a function; every call is recorded. */
export function stubFetch(routes: Array<[string, string | RegExp, unknown | ((call: Call) => unknown)]>) {
  const calls: Call[] = [];
  const fn = async (input: string | URL | Request, init?: RequestInit) => {
    const url = String(input);
    const method = String(init?.method ?? "GET").toUpperCase();
    const call: Call = { url, method, body: init?.body ? JSON.parse(String(init.body)) : undefined };
    calls.push(call);
    const route = routes.find(([m, matcher]) => m === method && (typeof matcher === "string" ? url.startsWith(matcher) : matcher.test(url)));
    if (!route) return new Response(JSON.stringify({ error: { code: "no_route", message: `no stub for ${method} ${url}` } }), { status: 599 });
    const value = typeof route[2] === "function" ? (route[2] as (call: Call) => unknown)(call) : route[2];
    if (value instanceof Response) return value;
    return new Response(JSON.stringify(value), { status: 200, headers: { "Content-Type": "application/json" } });
  };
  return { fn: fn as typeof fetch, calls };
}
