// Conversion between the editor's document and the Markdown saved in the
// database. Must read Markdown the same way as RichText.jsx.
import MarkdownIt from "markdown-it";
import { MarkdownParser, MarkdownSerializer, defaultMarkdownParser, defaultMarkdownSerializer, schema as baseSchema } from "prosemirror-markdown";
import { Schema, Slice } from "prosemirror-model";

/** What the link field accepts, completed ("www.x.com" -> "https://www.x.com"), or null. */
export function normalizeHref(value) {
  const href = String(value ?? "").trim();
  if (!href || /\s/.test(href)) return null;
  if (/^(https?:\/\/|mailto:|tel:)./i.test(href) || /^(\/(?!\/)|#)/.test(href)) return href;
  if (/^[^@/:]+@[^@/:]+\.[^@/:]+$/.test(href)) return `mailto:${href}`;
  if (/^[^/:@]+\.[a-z]{2,}(:\d+)?([/?#].*)?$/i.test(href)) return `https://${href}`;
  return null;
}

const image = baseSchema.spec.nodes.get("image");
const link = baseSchema.spec.marks.get("link");

// Pasted content: embedded images (data:, file:) would fill the text, and
// unsafe links would be dropped later anyway.
export const schema = new Schema({
  nodes: baseSchema.spec.nodes.update("image", {
    ...image,
    parseDOM: image.parseDOM.map((rule) => ({
      ...rule,
      getAttrs: (dom) => (/^(https?:\/\/|\/(?!\/))/i.test(dom.getAttribute("src")) ? rule.getAttrs(dom) : false),
    })),
  }),
  marks: baseSchema.spec.marks.update("link", {
    ...link,
    parseDOM: link.parseDOM.map((rule) => ({
      ...rule,
      getAttrs: (dom) => (normalizeHref(dom.getAttribute("href")) ? rule.getAttrs(dom) : false),
    })),
  }),
});

const tokenizer = () => new MarkdownIt("commonmark", { html: false }).disable("code");
const parser = new MarkdownParser(schema, tokenizer(), defaultMarkdownParser.tokens);
// In pasted plain text a single line break is a line break.
const pasteParser = new MarkdownParser(schema, tokenizer().disable("lheading"), {
  ...defaultMarkdownParser.tokens,
  softbreak: { node: "hard_break" },
});

// The default serializer misses "1)" and "=" at the start of a line, and every
// marker right after a line break.
function text(state, node, parent, index) {
  if (state.inAutolink) return state.text(node.text, false);
  const lineStart = index === 0 || parent.child(index - 1).type === schema.nodes.hard_break;
  let escaped = state.esc(node.text, lineStart);
  if (lineStart) escaped = escaped.replace(/^(\s*\d+)\)(?=\s|$)/, "$1\\)").replace(/^(\s*)=/, "$1\\=");
  return state.text(escaped, false);
}

const serializer = new MarkdownSerializer({ ...defaultMarkdownSerializer.nodes, text }, defaultMarkdownSerializer.marks, {
  // Typed "&lt;" and "<https://...>" stay as typed.
  escapeExtraCharacters: /&(?=#?\w+;)|<(?=[a-z][a-z0-9+.-]*:|[^\s<>@]+@)/gi,
});

export function parseMarkdown(markdown) {
  return parser.parse(String(markdown ?? ""));
}

export function toMarkdown(doc) {
  return serializer.serialize(doc).trim();
}

export function parsePastedText(text) {
  return Slice.maxOpen(pasteParser.parse(text).content);
}
