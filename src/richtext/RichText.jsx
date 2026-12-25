import Markdown from "react-markdown";
import "./richText.css";

/** HTML typed in the text shows up as text; it is never interpreted. */
function remarkHtmlAsText() {
  const data = this.data();
  (data.micromarkExtensions ??= []).push({ disable: { null: ["htmlFlow", "htmlText"] } });
}

const isExternal = (href) => /^https?:\/\//i.test(href ?? "");

const components = {
  // The page title is its only <h1>.
  h1: "h2",
  a: ({ href, title, children }) => (
    <a href={href} title={title} {...(isExternal(href) && { target: "_blank", rel: "noopener noreferrer" })}>
      {children}
    </a>
  ),
  img: ({ src, alt, title }) => <img src={src} alt={alt ?? ""} title={title} loading="lazy" />,
  // Focusable, so a long line can be scrolled with the keyboard.
  pre: ({ children }) => <pre tabIndex={0}>{children}</pre>,
};

/** Markdown, as saved by RichTextEditor, as formatted text. */
export default function RichText({ children }) {
  return (
    <div className="ui-rich-text">
      <Markdown remarkPlugins={[remarkHtmlAsText]} components={components}>
        {children}
      </Markdown>
    </div>
  );
}
