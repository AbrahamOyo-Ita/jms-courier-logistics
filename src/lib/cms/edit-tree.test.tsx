// @vitest-environment node
import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { Button } from "@/components/ui/button";
import { applyEdits, type Edits } from "./edit-tree";

const edits = (exact: Record<string, string>, parts?: Edits["parts"]): Edits => ({
  exact: new Map(Object.entries(exact)),
  parts,
});

const html = (node: React.ReactNode) => renderToStaticMarkup(<>{node}</>);

const Card = ({ title, points }: { title: string; points: { body: string }[] }) => (
  <article>
    <h3>{title}</h3>
    {points.map((p) => (
      <p key={p.body}>{p.body}</p>
    ))}
    <small>Written inside</small>
  </article>
);

const Page = () => (
  <main id="Title">
    <h1>Title</h1>
    <Card title="Card title" points={[{ body: "One" }, { body: "Two" }]} />
  </main>
);

describe("applyEdits", () => {
  it("returns the very same tree when nothing was edited", () => {
    const tree = Page();
    expect(applyEdits(tree, edits({}))).toBe(tree);
  });

  it("changes children, props, lists and the text inside nested components", () => {
    const out = html(applyEdits(Page(), edits({ "Card title": "New card", Two: "Second", "Written inside": "Deep" })));
    expect(out).toBe(
      '<main id="Title"><h1>Title</h1><article><h3>New card</h3><p>One</p><p>Second</p><small>Deep</small></article></main>',
    );
  });

  it("only touches whole texts, never a word inside another text", () => {
    expect(html(applyEdits(<p>One more</p>, edits({ One: "1" })))).toBe("<p>One more</p>");
  });

  it("replaces the phone number inside texts and links", () => {
    const tree = (
      <a href="tel:+2341" title="Call +234 1 today">
        +234 1
      </a>
    );
    const out = html(
      applyEdits(
        tree,
        edits({}, [
          ["+234 1", "+234 9"],
          ["+2341", "+2349"],
        ]),
      ),
    );
    expect(out).toBe('<a href="tel:+2349" title="Call +234 9 today">+234 9</a>');
  });

  it("edits what an async component returns, and leaves the original data alone", async () => {
    const data = { items: ["Alpha", "Beta"] };
    const List = async ({ items }: { items: string[] }) => {
      await Promise.resolve();
      return (
        <ul>
          {items.concat("Gamma").map((i) => (
            <li key={i}>{i}</li>
          ))}
        </ul>
      );
    };
    const tree = <List {...data} />;
    const el = applyEdits(<div>{tree}</div>, edits({ Beta: "B", Gamma: "G" })) as React.ReactElement<{
      children: React.ReactElement<typeof data & { __of: typeof List; __edits: Edits }>;
    }>;
    const { __of, __edits, ...props } = el.props.children.props;
    expect(html(applyEdits(await __of(props), __edits))).toBe("<ul><li>Alpha</li><li>B</li><li>G</li></ul>");
    expect(data.items).toEqual(["Alpha", "Beta"]);
  });

  it("keeps a button that wraps a link, or a component that renders one, in one piece", () => {
    const Anchor = ({ children, ...rest }: React.ComponentProps<"a">) => <a {...rest}>{children}</a>;
    const out = html(
      applyEdits(
        <div>
          <Button asChild arrow>
            <a href="/ship">Get a quote</a>
          </Button>
          <Button asChild>
            <Anchor href="/track">Track</Anchor>
          </Button>
        </div>,
        edits({ "Get a quote": "See prices", Track: "Follow it" }),
      ),
    );
    expect(out).toMatch(/<a [^>]*href="\/ship"[^>]*>See prices/);
    expect(out).toMatch(/<a (?=[^>]*href="\/track")(?=[^>]*rounded-full)[^>]*>Follow it/);
    expect(out).not.toContain("<button");
  });

  it("does not open a client component, but gives it its edited props", () => {
    const Client = Object.assign((_: { label: string }) => <b>Never run here</b>, {
      $$typeof: Symbol.for("react.client.reference"),
    });
    const out = applyEdits(<Client label="Old" />, edits({ Old: "New" }));
    expect(out.type).toBe(Client);
    expect(out.props).toEqual({ label: "New" });
  });
});
