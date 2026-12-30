import { useEffect, useRef, useState } from "react";
import { baseKeymap, chainCommands, exitCode, lift, setBlockType, toggleMark, wrapIn } from "prosemirror-commands";
import { history, redo, undo } from "prosemirror-history";
import { InputRule, inputRules, textblockTypeInputRule, wrappingInputRule } from "prosemirror-inputrules";
import { keymap } from "prosemirror-keymap";
import { liftListItem, sinkListItem, splitListItem, wrapInList } from "prosemirror-schema-list";
import { EditorState, NodeSelection, Selection } from "prosemirror-state";
import { EditorView } from "prosemirror-view";
import "prosemirror-view/style/prosemirror.css";
import { Button, Input } from "../components/Patterns";
import { normalizeHref, parseMarkdown, parsePastedText, schema, toMarkdown } from "./markdown";
import "./richText.css";

const { nodes, marks } = schema;

/** Texts of the buttons. An application with an editor in English passes its own in `txt`. */
const TEXT_PT = {
  label: "Formatação do texto",
  title: "Título",
  subtitle: "Subtítulo",
  bold: "Negrito",
  italic: "Itálico",
  bulletList: "Lista",
  orderedList: "Lista numerada",
  quote: "Citação",
  code: "Código",
  link: "Link",
  clear: "Limpar formatação",
  undo: "Desfazer",
  redo: "Refazer",
  linkAddress: "Endereço do link",
  linkApply: "Aplicar",
  linkRemove: "Remover link",
  linkCancel: "Cancelar",
  linkInvalid: "Endereço inválido. Ex.: www.borgonove.com",
  image: "Imagem",
  imageChoose: "Escolher imagem",
  imageDescription: "Descrição da imagem (opcional)",
  imageHelp: "O que a imagem mostra, para quem não consegue vê-la.",
  imageInsert: "Inserir imagem",
  imageSave: "Salvar descrição",
  imageRemove: "Remover imagem",
  imageSending: "Enviando a imagem…",
  imageFailed: "Não foi possível enviar a imagem. Tente de novo.",
};

/** Nearest node of one of the given types around the cursor, as { node, pos }, or null. */
function ancestor(state, ...types) {
  const { $from } = state.selection;
  for (let depth = $from.depth; depth > 0; depth -= 1) {
    if (types.includes($from.node(depth).type)) return { node: $from.node(depth), pos: $from.before(depth) };
  }
  return null;
}

function blockActive(state, type, attrs = {}) {
  const { parent } = state.selection.$from;
  return parent.type === type && Object.entries(attrs).every(([key, value]) => parent.attrs[key] === value);
}

function markActive(state, type) {
  const { empty, $from, from, to } = state.selection;
  if (empty) return Boolean(type.isInSet(state.storedMarks ?? $from.marks()));
  return state.doc.rangeHasMark(from, to, type);
}

const toggleBlock = (type, attrs) => (state, dispatch) =>
  (blockActive(state, type, attrs) ? setBlockType(nodes.paragraph) : setBlockType(type, attrs))(state, dispatch);

const toggleList = (type) => (state, dispatch) => {
  const list = ancestor(state, nodes.bullet_list, nodes.ordered_list);
  if (!list) return wrapInList(type)(state, dispatch);
  if (list.node.type === type) return liftListItem(nodes.list_item)(state, dispatch);
  dispatch?.(state.tr.setNodeMarkup(list.pos, type));
  return true;
};

const toggleQuote = (state, dispatch) =>
  (ancestor(state, nodes.blockquote) ? lift : wrapIn(nodes.blockquote))(state, dispatch);

function clearFormatting(state, dispatch) {
  const { from, to, empty } = state.selection;
  const tr = state.tr;
  if (empty) tr.setStoredMarks([]);
  else tr.removeMark(from, to);
  tr.setBlockType(from, to, nodes.paragraph);
  dispatch?.(tr);
  return true;
}

function insertBreak(state, dispatch) {
  if (state.selection.$from.parent.type !== nodes.paragraph) return false;
  dispatch?.(state.tr.replaceSelectionWith(nodes.hard_break.create()).scrollIntoView());
  return true;
}

/** Leaves a code block that ends the text, where there is nothing below to click. */
function leaveCode(state, dispatch) {
  const { $head, empty } = state.selection;
  if (!empty || !$head.parent.type.spec.code || $head.pos !== state.doc.content.size - 1) return false;
  return exitCode(state, dispatch);
}

// For people used to typing the symbols: "## ", "- ", "1. ", "> ", "```" and **bold**.
const typingRules = inputRules({
  rules: [
    textblockTypeInputRule(/^(#{1,3})\s$/, nodes.heading, (match) => ({ level: Math.max(2, match[1].length) })),
    wrappingInputRule(/^\s*[-*]\s$/, nodes.bullet_list),
    wrappingInputRule(/^(\d+)\.\s$/, nodes.ordered_list, (match) => ({ order: Number(match[1]) })),
    wrappingInputRule(/^\s*>\s$/, nodes.blockquote),
    textblockTypeInputRule(/^```$/, nodes.code_block),
    // The last "*" is being typed, so it is not in the document yet.
    new InputRule(/\*\*([^*\s](?:[^*]*[^*\s])?)\*\*$/, (state, match, start, end) =>
      state.tr
        .addMark(start + 2, end - 1, marks.strong.create())
        .delete(end - 1, end)
        .delete(start, start + 2)
        .removeStoredMark(marks.strong),
    ),
  ],
});

function createState(markdown, onLink) {
  return EditorState.create({
    doc: parseMarkdown(markdown),
    plugins: [
      typingRules,
      keymap({
        "Mod-b": toggleMark(marks.strong),
        "Mod-i": toggleMark(marks.em),
        "Mod-k": () => {
          onLink();
          return true;
        },
        "Mod-z": undo,
        "Shift-Mod-z": redo,
        "Mod-y": redo,
        Enter: splitListItem(nodes.list_item),
        "Shift-Enter": chainCommands(exitCode, insertBreak),
        Tab: sinkListItem(nodes.list_item),
        "Shift-Tab": liftListItem(nodes.list_item),
        ArrowDown: leaveCode,
      }),
      keymap(baseKeymap),
      history(),
    ],
  });
}

/** The link around the cursor or at the start of the selection, as { href, from, to }, or null. */
function currentLink(state) {
  const { $from } = state.selection;
  const { parent } = $from;
  const start = $from.start();
  let found = null;
  parent.forEach((node, offset) => {
    const mark = marks.link.isInSet(node.marks);
    const from = start + offset;
    const to = from + node.nodeSize;
    if (!mark) return;
    // Bold inside a link splits it into several text nodes.
    if (found?.to === from && found.href === mark.attrs.href) found.to = to;
    else if (!found || found.to < $from.pos) found = { href: mark.attrs.href, from, to };
  });
  return found && found.from <= $from.pos && $from.pos <= found.to ? found : null;
}

const imagesIn = (transfer) => [...(transfer?.files ?? [])].filter((file) => file.type.startsWith("image/"));

/**
 * Formatted text field. `value` and `onChange` use Markdown, but the person
 * only sees formatted text. Opening a text never rewrites it: `onChange` runs
 * only when the text changes.
 *
 * With `uploadImage(file)`, which resolves to { url } or { message }, images can be
 * chosen, pasted and dropped in the text. Without it, there is no image button.
 */
export default function RichTextEditor({ id, value, onChange, uploadImage, labelledBy, describedBy, invalid, txt: ownTxt }) {
  const txt = { ...TEXT_PT, ...ownTxt };
  const mountRef = useRef(null);
  const viewRef = useRef(null);
  const markdownRef = useRef(value);
  const onChangeRef = useRef(onChange);
  const [state, setState] = useState(null);
  // null: closed. Otherwise { href, from, to, error }.
  const [linkForm, setLinkForm] = useState(null);
  // null: closed. Otherwise { alt, file } for a new image or { alt, pos } for the one selected.
  const [imageForm, setImageForm] = useState(null);
  const [imageStatus, setImageStatus] = useState(null);
  const uploadImageRef = useRef(uploadImage);

  useEffect(() => {
    onChangeRef.current = onChange;
    uploadImageRef.current = uploadImage;
  });

  function openLink() {
    const view = viewRef.current;
    const { from, to, empty } = view.state.selection;
    const link = currentLink(view.state);
    setImageForm(null);
    setLinkForm(link && empty ? { ...link, exists: true } : { href: link?.href ?? "", from, to, exists: Boolean(link) });
  }

  function openImage() {
    const { selection } = viewRef.current.state;
    setLinkForm(null);
    setImageStatus(null);
    setImageForm(selection.node?.type === nodes.image ? { alt: selection.node.attrs.alt ?? "", pos: selection.from } : { alt: "", file: null });
  }

  function insertImage(src, alt) {
    const { state: current } = viewRef.current;
    viewRef.current.dispatch(current.tr.replaceSelectionWith(nodes.image.create({ src, alt: alt.trim() || null }), false).scrollIntoView());
  }

  /** Sends the images, in order, and puts each one where the cursor is. Resolves to false when one fails. */
  async function sendImages(files, alt = "") {
    setImageStatus({ text: txt.imageSending });
    for (const file of files) {
      const result = await Promise.resolve(uploadImageRef.current(file)).catch(() => null);
      // The editor was closed meanwhile.
      if (!viewRef.current) return false;
      if (!result?.url) {
        setImageStatus({ error: true, text: result?.message || txt.imageFailed });
        return false;
      }
      insertImage(result.url, alt);
    }
    setImageStatus(null);
    return true;
  }

  /** Images pasted or dropped. False leaves the event to the editor. */
  function takeImages(view, event, transfer) {
    const files = uploadImageRef.current ? imagesIn(transfer) : [];
    // Copied from a page or from Word, the text comes with an image of itself.
    if (files.length === 0 || transfer.getData("text/plain") || blockActive(view.state, nodes.code_block)) return false;
    event.preventDefault();
    sendImages(files);
    return true;
  }

  useEffect(() => {
    const view = new EditorView(mountRef.current, {
      state: createState(markdownRef.current, openLink),
      clipboardTextParser: (text) => parsePastedText(text),
      handlePaste: (current, event) => takeImages(current, event, event.clipboardData),
      handleDrop(current, event) {
        // Something of the text itself is being moved.
        if (current.dragging) return false;
        const target = current.posAtCoords({ left: event.clientX, top: event.clientY });
        if (target && uploadImageRef.current && imagesIn(event.dataTransfer).length > 0) {
          current.dispatch(current.state.tr.setSelection(Selection.near(current.state.doc.resolve(target.pos))));
        }
        return takeImages(current, event, event.dataTransfer);
      },
      dispatchTransaction(transaction) {
        const next = view.state.apply(transaction);
        view.updateState(next);
        setState(next);
        if (transaction.docChanged) {
          // Positions kept by an open link form would be stale.
          setLinkForm(null);
          setImageForm(null);
          markdownRef.current = toMarkdown(next.doc);
          onChangeRef.current(markdownRef.current);
        }
      },
    });
    viewRef.current = view;
    setState(view.state);
    return () => {
      viewRef.current = null;
      view.destroy();
    };
  }, []);

  // Text that came from outside (as saved by the server).
  useEffect(() => {
    if (value === markdownRef.current) return;
    markdownRef.current = value;
    const view = viewRef.current;
    view.updateState(createState(value, openLink));
    setState(view.state);
  }, [value]);

  useEffect(() => {
    viewRef.current.setProps({
      attributes: {
        id,
        class: "ui-rich-editor-content ui-rich-text",
        role: "textbox",
        "aria-multiline": "true",
        "aria-labelledby": labelledBy,
        ...(describedBy && { "aria-describedby": describedBy }),
        ...(invalid && { "aria-invalid": "true" }),
      },
    });
  }, [id, labelledBy, describedBy, invalid]);

  function run(command) {
    const view = viewRef.current;
    command(view.state, view.dispatch);
    view.focus();
  }

  function closeLink() {
    setLinkForm(null);
    viewRef.current.focus();
  }

  function applyLink() {
    const href = normalizeHref(linkForm.href);
    if (!href) {
      setLinkForm({ ...linkForm, error: true });
      return;
    }
    const { from, to } = linkForm;
    const mark = marks.link.create({ href });
    run((current, dispatch) => {
      const tr = current.tr;
      if (from === to) tr.insert(from, schema.text(linkForm.href.trim(), [mark]));
      else tr.removeMark(from, to, marks.link).addMark(from, to, mark);
      dispatch(tr);
    });
  }

  function removeLink() {
    const { from, to } = linkForm;
    run((current, dispatch) => dispatch(current.tr.removeMark(from, to, marks.link)));
  }

  function closeImage() {
    setImageForm(null);
    setImageStatus(null);
    viewRef.current.focus();
  }

  async function applyImage() {
    const { alt, file, pos } = imageForm;
    if (pos !== undefined) {
      run((current, dispatch) => {
        const tr = current.tr.setNodeAttribute(pos, "alt", alt.trim() || null);
        dispatch(tr.setSelection(NodeSelection.create(tr.doc, pos)));
      });
      setImageForm(null);
    } else if (file && (await sendImages([file], alt))) viewRef.current?.focus();
  }

  function removeImage() {
    run((current, dispatch) => dispatch(current.tr.delete(imageForm.pos, imageForm.pos + 1)));
  }

  const sending = Boolean(imageStatus && !imageStatus.error);
  const inCode = Boolean(state && blockActive(state, nodes.code_block));
  const buttons = state
    ? [
        { key: "title", command: toggleBlock(nodes.heading, { level: 2 }), pressed: blockActive(state, nodes.heading, { level: 2 }) },
        { key: "subtitle", command: toggleBlock(nodes.heading, { level: 3 }), pressed: blockActive(state, nodes.heading, { level: 3 }) },
        { key: "bold", command: toggleMark(marks.strong), pressed: markActive(state, marks.strong), disabled: inCode },
        { key: "italic", command: toggleMark(marks.em), pressed: markActive(state, marks.em), disabled: inCode },
        { key: "bulletList", command: toggleList(nodes.bullet_list), pressed: ancestor(state, nodes.bullet_list, nodes.ordered_list)?.node.type === nodes.bullet_list },
        { key: "orderedList", command: toggleList(nodes.ordered_list), pressed: ancestor(state, nodes.bullet_list, nodes.ordered_list)?.node.type === nodes.ordered_list },
        { key: "quote", command: toggleQuote, pressed: Boolean(ancestor(state, nodes.blockquote)) },
        { key: "code", command: toggleBlock(nodes.code_block), pressed: inCode },
        { key: "link", open: openLink, pressed: markActive(state, marks.link), disabled: inCode },
        ...(uploadImage ? [{ key: "image", open: openImage, pressed: state.selection.node?.type === nodes.image, disabled: inCode || sending }] : []),
        { key: "clear", command: clearFormatting },
        { key: "undo", command: undo, disabled: !undo(state) },
        { key: "redo", command: redo, disabled: !redo(state) },
      ]
    : [];

  return (
    <div className="ui-rich-editor">
      <div role="toolbar" aria-label={txt.label} aria-controls={id} className="ui-rich-editor-format">
        {buttons.map(({ key, command, open, pressed, disabled }) => (
          <button
            key={key}
            type="button"
            aria-pressed={pressed}
            disabled={disabled}
            // Keeps the selection in the text.
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => (command ? run(command) : open())}
          >
            {txt[key]}
          </button>
        ))}
      </div>

      {linkForm && (
        <div
          className="ui-rich-editor-link"
          onKeyDown={(event) => {
            if (event.key === "Escape") closeLink();
            // Enter would submit the form around it.
            if (event.key === "Enter" && event.target.tagName === "INPUT") {
              event.preventDefault();
              applyLink();
            }
          }}
        >
          <div className="ui-field">
            <label htmlFor={`${id}-link`}>{txt.linkAddress}</label>
            <Input
              id={`${id}-link`}
              type="text"
              inputMode="url"
              autoFocus
              autoComplete="off"
              spellCheck={false}
              value={linkForm.href}
              onChange={(event) => setLinkForm({ ...linkForm, href: event.target.value, error: false })}
              aria-invalid={linkForm.error || undefined}
              aria-describedby={linkForm.error ? `${id}-link-error` : undefined}
            />
            {linkForm.error && (
              <p id={`${id}-link-error`} role="alert" className="ui-field-error text-sm">
                {txt.linkInvalid}
              </p>
            )}
          </div>
          <Button variant="primary" onClick={applyLink}>{txt.linkApply}</Button>
          {linkForm.exists && <Button variant="secondary" onClick={removeLink}>{txt.linkRemove}</Button>}
          <Button variant="secondary" onClick={closeLink}>{txt.linkCancel}</Button>
        </div>
      )}

      {imageForm && (
        <div
          className="ui-rich-editor-link"
          onKeyDown={(event) => {
            if (event.key === "Escape") closeImage();
            if (event.key === "Enter" && event.target.type === "text") {
              event.preventDefault();
              applyImage();
            }
          }}
        >
          {imageForm.pos === undefined && (
            <label className="ui-button ui-button--secondary ui-rich-editor-file">
              <span>{imageForm.file?.name ?? txt.imageChoose}</span>
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp,image/gif"
                className="sr-only"
                autoFocus
                disabled={sending}
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  if (file) setImageForm((current) => ({ ...current, file }));
                  setImageStatus(null);
                }}
              />
            </label>
          )}
          <div className="ui-field">
            <label htmlFor={`${id}-image`}>{txt.imageDescription}</label>
            <Input
              id={`${id}-image`}
              type="text"
              maxLength={300}
              autoComplete="off"
              value={imageForm.alt}
              onChange={(event) => setImageForm({ ...imageForm, alt: event.target.value })}
              aria-describedby={`${id}-image-help`}
            />
            <p id={`${id}-image-help`} className="ui-muted">{txt.imageHelp}</p>
          </div>
          <Button variant="primary" disabled={sending || (imageForm.pos === undefined && !imageForm.file)} onClick={applyImage}>
            {imageForm.pos === undefined ? txt.imageInsert : txt.imageSave}
          </Button>
          {imageForm.pos !== undefined && <Button variant="secondary" onClick={removeImage}>{txt.imageRemove}</Button>}
          <Button variant="secondary" onClick={closeImage}>{txt.linkCancel}</Button>
        </div>
      )}
      {imageStatus && (
        <p role={imageStatus.error ? "alert" : "status"} className={`ui-rich-editor-status ${imageStatus.error ? "ui-field-error" : "ui-muted"}`}>
          {imageStatus.text}
        </p>
      )}

      <div ref={mountRef} />
    </div>
  );
}
