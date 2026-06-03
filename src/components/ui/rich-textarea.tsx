"use client";

import { useEditor, EditorContent, Mark, type Editor } from "@tiptap/react";
import { BubbleMenu } from "@tiptap/react/menus";
import { Node, Extension, mergeAttributes } from "@tiptap/core";
import StarterKit from "@tiptap/starter-kit";
import Image from "@tiptap/extension-image";
import Placeholder from "@tiptap/extension-placeholder";
import { Table } from "@tiptap/extension-table";
import { TableRow } from "@tiptap/extension-table-row";
import { TableCell } from "@tiptap/extension-table-cell";
import { TableHeader } from "@tiptap/extension-table-header";
import { Fragment } from "prosemirror-model";
import { TextSelection } from "prosemirror-state";
import { useCallback, useEffect, useMemo, useRef } from "react";
import { createPortal } from "react-dom";
import { cn } from "@/lib/utils";
import { Bold, Italic, Heading1, Heading2, Heading3, Type, ALargeSmall, List, ListOrdered, ImagePlus, Loader2, X, ChevronLeft, ChevronRight, Columns2 } from "lucide-react";

function prepareRichHtmlForDisplay(html: string): string {
  const expandHeadingBreaks = html.replace(
    /<(h[1-6])([^>]*)>([\s\S]*?)<\/\1>/gi,
    (match, tag: string, attrs = "", inner = "") => {
      const trailingBreaks = inner.match(/(?:\s*<br\s*\/?>)+\s*$/i);
      if (!trailingBreaks) return match;

      const headingContent = inner.slice(0, inner.length - trailingBreaks[0].length);
      return `<${tag}${attrs}>${headingContent}</${tag}><p><br></p>`;
    }
  );

  return expandHeadingBreaks.replace(/<p([^>]*)>(?:\s|&nbsp;)*<\/p>/g, (_match, attrs = "") => {
    return `<p${attrs}><br></p>`;
  });
}

function stripGeneratedSpacers(html: string): string {
  return html.replace(/<p[^>]*data-rich-spacer=["']true["'][^>]*>\s*(?:<br\s*\/?>)?\s*<\/p>/gi, "");
}

function preserveEmptyHtmlBlocks(html: string): string {
  return stripGeneratedSpacers(html)
    .replace(/<(p|div)(?:\s[^>]*)?>(?:\s|&nbsp;|<br\s*\/?>)*<\/\1>/gi, "<p><br></p>")
    .replace(/(?:<br\s*\/?>\s*){2,}/gi, "<br><p><br></p>");
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function plainTextToHtml(text: string): string {
  return text
    .replace(/\r\n?/g, "\n")
    .split("\n")
    .map((line) => {
      if (!line.trim()) return "<p><br></p>";
      const content = escapeHtml(line).replace(/ {2,}/g, (m) => " " + "&nbsp;".repeat(m.length - 1));
      return `<p>${content}</p>`;
    })
    .join("");
}

const SmallText = Mark.create({
  name: "smallText",
  parseHTML() {
    return [{ tag: "small" }];
  },
  renderHTML() {
    return ["small", 0];
  },
});

const SmallerText = Mark.create({
  name: "smallerText",
  parseHTML() {
    return [{ tag: 'span[data-size="xs"]' }];
  },
  renderHTML() {
    return ["span", { "data-size": "xs", class: "text-xs-custom" }, 0];
  },
});
import { useState } from "react";

// --- 2-column layout extensions ---

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    columns: { toggleColumns: (cols?: number) => ReturnType };
  }
}

const ColumnExtension = Node.create({
  name: "column",
  content: "block+",
  parseHTML() { return [{ tag: 'div[data-type="column"]' }]; },
  renderHTML({ HTMLAttributes }) {
    return ["div", mergeAttributes(HTMLAttributes, { "data-type": "column", class: "rich-editor-column" }), 0];
  },
});

const ColumnsExtension = Node.create({
  name: "columns",
  group: "block",
  content: "column{2,4}",
  isolating: true,
  parseHTML() { return [{ tag: 'div[data-type="columns"]' }]; },
  renderHTML({ HTMLAttributes }) {
    return ["div", mergeAttributes(HTMLAttributes, { "data-type": "columns", class: "rich-editor-columns" }), 0];
  },
  addCommands() {
    return {
      toggleColumns: (cols = 2) => ({ chain, state }) => {
        const { $from } = state.selection;

        // If inside a columns node → unwrap (flatten all columns into blocks)
        for (let d = $from.depth; d >= 0; d--) {
          if ($from.node(d).type.name === "columns") {
            const columnsNode = $from.node(d);
            const from = $from.before(d);
            const to = $from.after(d);
            return chain().command(({ tr }) => {
              const blocks: ReturnType<typeof state.schema.nodes.paragraph.create>[] = [];
              columnsNode.forEach((col) => col.forEach((b) => blocks.push(b as never)));
              tr.replaceWith(from, to, Fragment.fromArray(blocks));
              return true;
            }).run();
          }
        }

        // Otherwise → wrap current top-level block in columns
        if ($from.depth < 1) return false;
        const block = $from.node(1);
        const from = $from.before(1);
        const to = $from.after(1);

        return chain().command(({ tr, state: s }) => {
          const columnType = s.schema.nodes.column;
          const columnsType = s.schema.nodes.columns;
          if (!columnType || !columnsType) return false;
          const firstCol = columnType.create(null, [block]);
          const otherCols = Array.from({ length: cols - 1 }, () =>
            columnType.create(null, [s.schema.nodes.paragraph.create()])
          );
          tr.replaceWith(from, to, columnsType.create(null, [firstCol, ...otherCols]));
          // Place cursor at start of first column content
          // from+1=inside columns, from+2=inside first column, from+3=inside first block
          const cursorPos = from + 3;
          tr.setSelection(TextSelection.create(tr.doc, cursorPos));
          return true;
        }).run();
      },
    };
  },
});

// When pressing Enter inside a heading, create a normal paragraph instead.
// When pressing Backspace at the start of a paragraph that follows a heading,
// move cursor to end of heading instead of merging the paragraph into it.
const HeadingEnterParagraph = Extension.create({
  name: "headingEnterParagraph",
  addKeyboardShortcuts() {
    return {
      Enter: ({ editor }) => {
        const { $from } = editor.state.selection;
        if ($from.parent.type.name !== "heading") return false;
        const paragraphType = editor.state.schema.nodes.paragraph;
        if (!paragraphType) return false;
        return editor.chain().command(({ tr, dispatch }) => {
          tr.split($from.pos, 1, [{ type: paragraphType }]);
          if (dispatch) dispatch(tr);
          return true;
        }).run();
      },
      Backspace: ({ editor }) => {
        const { $from, empty } = editor.state.selection;
        if (!empty || $from.parentOffset !== 0) return false;
        if ($from.parent.type.name === "heading") return false;
        const blockStart = $from.before($from.depth);
        if (blockStart <= 0) return false;
        const $prev = editor.state.doc.resolve(blockStart - 1);
        if ($prev.parent.type.name !== "heading") return false;
        // If the current block is empty → delete it and move cursor to end of heading
        if ($from.parent.nodeSize === 2) {
          editor.chain().command(({ tr }) => {
            tr.delete(blockStart, blockStart + 2);
            tr.setSelection(TextSelection.create(tr.doc, blockStart - 1));
            return true;
          }).run();
          return true;
        }
        // Block has content → move cursor to end of heading instead of merging
        editor.commands.setTextSelection(blockStart - 1);
        return true;
      },
    };
  },
});

function ReadOnlyRichContent({ html, placeholder }: { html: string; placeholder?: string }) {
  const [lightboxSrc, setLightboxSrc] = useState<string | null>(null);
  const isEmpty = !html || html === "<p></p>";

  // Preserve empty paragraphs (spacers) — TipTap's getHTML() strips the
  // internal <br> ProseMirror uses, so browsers collapse them to zero height.
  const displayHtml = useMemo(
    () => prepareRichHtmlForDisplay(html),
    [html]
  );

  const allImageSrcs = useMemo(() => {
    const matches = [...html.matchAll(/<img[^>]+src="([^"]+)"/g)];
    return matches.map((m) => m[1]);
  }, [html]);

  const currentIndex = lightboxSrc ? allImageSrcs.indexOf(lightboxSrc) : -1;

  const handleClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement;
    if (target.tagName === "IMG") {
      setLightboxSrc((target as HTMLImageElement).src);
    }
  };

  useEffect(() => {
    if (!lightboxSrc) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setLightboxSrc(null);
      if (e.key === "ArrowLeft" && currentIndex > 0) setLightboxSrc(allImageSrcs[currentIndex - 1]);
      if (e.key === "ArrowRight" && currentIndex < allImageSrcs.length - 1) setLightboxSrc(allImageSrcs[currentIndex + 1]);
    };
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [lightboxSrc, currentIndex, allImageSrcs]);

  const lightbox = lightboxSrc && typeof document !== "undefined" ? createPortal(
    <div
      onClick={(e) => { if (e.target === e.currentTarget) setLightboxSrc(null); }}
      style={{ position: "fixed", inset: 0, zIndex: 9999, background: "rgba(0,0,0,0.95)", display: "flex", alignItems: "center", justifyContent: "center" }}
    >
      <button onClick={() => setLightboxSrc(null)} style={{ position: "absolute", top: 16, right: 16, background: "rgba(255,255,255,0.1)", border: "none", borderRadius: 8, padding: 8, cursor: "pointer", color: "white", display: "flex" }}>
        <X className="h-6 w-6" />
      </button>
      {currentIndex > 0 && (
        <button onClick={() => setLightboxSrc(allImageSrcs[currentIndex - 1])} style={{ position: "absolute", left: 16, top: "50%", transform: "translateY(-50%)", background: "rgba(255,255,255,0.1)", border: "none", borderRadius: 8, padding: 8, cursor: "pointer", color: "white", display: "flex" }}>
          <ChevronLeft className="h-8 w-8" />
        </button>
      )}
      {currentIndex < allImageSrcs.length - 1 && (
        <button onClick={() => setLightboxSrc(allImageSrcs[currentIndex + 1])} style={{ position: "absolute", right: 16, top: "50%", transform: "translateY(-50%)", background: "rgba(255,255,255,0.1)", border: "none", borderRadius: 8, padding: 8, cursor: "pointer", color: "white", display: "flex" }}>
          <ChevronRight className="h-8 w-8" />
        </button>
      )}
      <img
        src={lightboxSrc}
        alt="Content image"
        onClick={(e) => e.stopPropagation()}
        style={{ maxWidth: "calc(100vw - 120px)", maxHeight: "calc(100vh - 80px)", objectFit: "contain", borderRadius: 8, display: "block" }}
      />
    </div>,
    document.body
  ) : null;

  return (
    <>
      {isEmpty ? (
        <p className="text-sm text-muted-foreground italic">{placeholder || "—"}</p>
      ) : (
        <div
          className="rich-editor-content"
          dangerouslySetInnerHTML={{ __html: displayHtml }}
          onClick={handleClick}
          style={{ cursor: "auto" }}
        />
      )}
      {lightbox}
    </>
  );
}

interface RichTextareaProps {
  value: string;
  onChange: (html: string) => void;
  onBlur?: () => void;
  placeholder?: string;
  className?: string;
  uploadContext?: string;
  readOnly?: boolean;
}

const ResizableImage = Image.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      width: {
        default: null,
        parseHTML: (element) => element.getAttribute("width") || element.style.width || null,
        renderHTML: (attributes) => {
          if (!attributes.width) return {};
          return { width: attributes.width, style: `width: ${attributes.width}px` };
        },
      },
    };
  },

  addNodeView() {
    return ({ node, getPos, editor }) => {
      const container = document.createElement("div");
      container.classList.add("rich-editor-image-wrapper");
      container.contentEditable = "false";

      const img = document.createElement("img");
      img.src = node.attrs.src;
      img.alt = node.attrs.alt || "";
      if (node.attrs.width) {
        img.style.width = `${node.attrs.width}px`;
      }
      img.draggable = false;

      // Resize handle
      const handle = document.createElement("div");
      handle.classList.add("rich-editor-resize-handle");

      container.appendChild(img);
      container.appendChild(handle);

      let startX = 0;
      let startWidth = 0;

      const onMouseMove = (e: MouseEvent) => {
        const newWidth = Math.max(50, startWidth + (e.clientX - startX));
        img.style.width = `${newWidth}px`;
      };

      const onMouseUp = (e: MouseEvent) => {
        document.removeEventListener("mousemove", onMouseMove);
        document.removeEventListener("mouseup", onMouseUp);
        const newWidth = Math.max(50, startWidth + (e.clientX - startX));
        const pos = typeof getPos === "function" ? getPos() : null;
        if (pos !== null && pos !== undefined) {
          try {
            editor.chain().focus().command(({ tr, state }) => {
              const resolvedNode = state.doc.nodeAt(pos);
              if (!resolvedNode) return false;
              tr.setNodeMarkup(pos, resolvedNode.type, {
                ...resolvedNode.attrs,
                width: Math.round(newWidth),
              });
              return true;
            }).run();
          } catch {
            // ignore stale position errors
          }
        }
      };

      handle.addEventListener("mousedown", (e: MouseEvent) => {
        e.preventDefault();
        startX = e.clientX;
        startWidth = img.getBoundingClientRect().width;
        document.addEventListener("mousemove", onMouseMove);
        document.addEventListener("mouseup", onMouseUp);
      });

      return {
        dom: container,
        update: (updatedNode) => {
          if (updatedNode.type !== node.type) return false;
          img.src = updatedNode.attrs.src;
          if (updatedNode.attrs.width) {
            img.style.width = `${updatedNode.attrs.width}px`;
          }
          node = updatedNode;
          return true;
        },
        destroy: () => {
          document.removeEventListener("mousemove", onMouseMove);
          document.removeEventListener("mouseup", onMouseUp);
        },
      };
    };
  },
});

function ToolbarButtons({
  editor,
  onImageClick,
}: {
  editor: Editor;
  onImageClick?: () => void;
}) {
  return (
    <>
      <button
        type="button"
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => editor.chain().focus().toggleHeading({ level: 1 }).run()}
        className={cn(
          "rich-editor-btn",
          editor.isActive("heading", { level: 1 }) && "rich-editor-btn-active"
        )}
        title="Heading 1"
      >
        <Heading1 className="h-3.5 w-3.5" />
      </button>
      <button
        type="button"
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}
        className={cn(
          "rich-editor-btn",
          editor.isActive("heading", { level: 2 }) && "rich-editor-btn-active"
        )}
        title="Heading 2"
      >
        <Heading2 className="h-3.5 w-3.5" />
      </button>
      <button
        type="button"
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => editor.chain().focus().toggleHeading({ level: 3 }).run()}
        className={cn(
          "rich-editor-btn",
          editor.isActive("heading", { level: 3 }) && "rich-editor-btn-active"
        )}
        title="Heading 3"
      >
        <Heading3 className="h-3.5 w-3.5" />
      </button>
      <button
        type="button"
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => {
          editor.chain().focus()
            .setParagraph()
            .unsetMark("smallText")
            .unsetMark("smallerText")
            .run();
        }}
        className={cn(
          "rich-editor-btn",
          !editor.isActive("heading") && !editor.isActive("smallText") && !editor.isActive("smallerText") && "rich-editor-btn-active"
        )}
        title="Normal text"
      >
        <Type className="h-3.5 w-3.5" />
      </button>
      <button
        type="button"
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => editor.chain().focus().toggleMark("smallText").run()}
        className={cn(
          "rich-editor-btn",
          editor.isActive("smallText") && "rich-editor-btn-active"
        )}
        title="Small text (11px)"
      >
        <ALargeSmall className="h-3.5 w-3.5" />
      </button>
      <button
        type="button"
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => editor.chain().focus().toggleMark("smallerText").run()}
        className={cn(
          "rich-editor-btn",
          editor.isActive("smallerText") && "rich-editor-btn-active"
        )}
        title="Smaller text (10px)"
      >
        <span className="text-[9px] font-semibold leading-none">xs</span>
      </button>
      <div className="w-px h-4 bg-border mx-0.5" />
      <button
        type="button"
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => editor.chain().focus().toggleBold().run()}
        className={cn(
          "rich-editor-btn",
          editor.isActive("bold") && "rich-editor-btn-active"
        )}
        title="Bold"
      >
        <Bold className="h-3.5 w-3.5" />
      </button>
      <button
        type="button"
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => editor.chain().focus().toggleItalic().run()}
        className={cn(
          "rich-editor-btn",
          editor.isActive("italic") && "rich-editor-btn-active"
        )}
        title="Italic"
      >
        <Italic className="h-3.5 w-3.5" />
      </button>
      <div className="w-px h-4 bg-border mx-0.5" />
      <button
        type="button"
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => editor.chain().focus().toggleBulletList().run()}
        className={cn(
          "rich-editor-btn",
          editor.isActive("bulletList") && "rich-editor-btn-active"
        )}
        title="Bullet list"
      >
        <List className="h-3.5 w-3.5" />
      </button>
      <button
        type="button"
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => editor.chain().focus().toggleOrderedList().run()}
        className={cn(
          "rich-editor-btn",
          editor.isActive("orderedList") && "rich-editor-btn-active"
        )}
        title="Numbered list"
      >
        <ListOrdered className="h-3.5 w-3.5" />
      </button>
      <div className="w-px h-4 bg-border mx-0.5" />
      {onImageClick && (
        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={onImageClick}
          className="rich-editor-btn"
          title="Insert image"
        >
          <ImagePlus className="h-3.5 w-3.5" />
        </button>
      )}
      <button
        type="button"
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => editor.chain().focus().toggleColumns(2).run()}
        className={cn("rich-editor-btn", editor.isActive("columns") && "rich-editor-btn-active")}
        title="2 colonnes (toggle)"
      >
        <Columns2 className="h-3.5 w-3.5" />
      </button>
    </>
  );
}

function EditableRichTextarea({
  value,
  onChange,
  onBlur,
  placeholder,
  className,
  uploadContext = "misc",
}: Omit<RichTextareaProps, "readOnly">) {
  const [uploading, setUploading] = useState(false);
  const suppressUpdate = useRef(false);

  const editor = useEditor({
    immediatelyRender: false,
    extensions: [
      StarterKit.configure({
        heading: { levels: [1, 2, 3] },
      }),
      SmallText,
      SmallerText,
      ResizableImage.configure({
        inline: true,
        allowBase64: false,
      }),
      Placeholder.configure({
        placeholder: placeholder || "",
      }),
      ColumnExtension,
      ColumnsExtension,
      HeadingEnterParagraph,
      Table.configure({ resizable: false }),
      TableRow,
      TableHeader,
      TableCell,
    ],
    content: value || "",
    editorProps: {
      attributes: {
        class: "rich-editor-content",
      },
    },
    onUpdate: ({ editor }) => {
      if (suppressUpdate.current) return;
      let html = editor.getHTML();
      // TipTap returns <p></p> for empty content
      if (html === "<p></p>") { onChange(""); return; }
      html = stripGeneratedSpacers(html);
      onChange(html);
    },
    onBlur: () => {
      onBlur?.();
    },
  });

  // Sync external value changes
  useEffect(() => {
    if (!editor) return;
    const current = editor.getHTML();
    const normalizedCurrent = current === "<p></p>" ? "" : current;
    const normalizedValue = value || "";
    // onUpdate converts <p></p> → <p><br></p> before storing, but the editor
    // still holds <p></p> internally. Normalise both sides so the comparison
    // ignores that difference and we don't force a needless setContent.
    const norm = (s: string) =>
      s.replace(/<p([^>]*)><br\s*\/?><\/p>/g, "<p$1></p>");
    if (norm(normalizedCurrent) !== norm(normalizedValue)) {
      suppressUpdate.current = true;
      editor.commands.setContent(normalizedValue || "<p></p>");
      suppressUpdate.current = false;
    }
  }, [value, editor]);

  const uploadImage = useCallback(
    async (file: File) => {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("context", uploadContext);

      const res = await fetch("/api/marketplans/images", {
        method: "POST",
        body: formData,
      });

      if (!res.ok) throw new Error("Upload failed");
      const { url } = await res.json();
      return url as string;
    },
    [uploadContext]
  );

  const insertImage = useCallback(
    async (file: File) => {
      if (!editor) return;
      setUploading(true);
      try {
        const url = await uploadImage(file);
        editor.chain().focus().setImage({ src: url }).run();
      } catch (err) {
        console.error("Failed to upload image:", err);
      } finally {
        setUploading(false);
      }
    },
    [editor, uploadImage]
  );

  // Handle paste with images
  useEffect(() => {
    if (!editor) return;

    // Convert internal runs of 2+ spaces to space + nbsp(s) so the browser
    // doesn't collapse them. Single spaces and leading whitespace are left alone.
    const preserveSpaces = (s: string): string =>
      s.replace(/ {2,}/g, (m) => " " + "\u00A0".repeat(m.length - 1));

    // Walk text nodes and preserve internal multi-space runs. Whitespace-only
    // text nodes (formatting between tags) are skipped so lists/paragraphs aren't broken.
    const preserveWhitespaceInHtml = (html: string): string => {
      try {
        const doc = new DOMParser().parseFromString(html, "text/html");
        const walker = doc.createTreeWalker(doc.body, NodeFilter.SHOW_TEXT);
        const nodes: globalThis.Text[] = [];
        let n: globalThis.Node | null = walker.nextNode();
        while (n) {
          nodes.push(n as globalThis.Text);
          n = walker.nextNode();
        }
        for (const t of nodes) {
          if (!t.textContent || !/\S/.test(t.textContent)) continue;
          t.textContent = preserveSpaces(t.textContent);
        }
        return doc.body.innerHTML;
      } catch {
        return html;
      }
    };

    // Only intercept pastes to upload pasted images. Everything else
    // (lists, tables, headings, plain text) is handled by ProseMirror's
    // native clipboard parser, which correctly splits the current paragraph
    // when inserting block-level structure.
    const handlePaste = (_view: unknown, event: ClipboardEvent) => {
      const items = event.clipboardData?.items;
      if (!items) return false;

      const text = event.clipboardData?.getData("text/plain");
      const html = event.clipboardData?.getData("text/html") || "";
      const hasHtml = !!html;
      const hasBlankTextLines = !!text && /\n\s*\n/.test(text);
      const hasRichHtml = /<(ul|ol|li|table|img|strong|b|em|i|h[1-6]|blockquote)\b/i.test(html);
      const hasExplicitHtmlSpacing =
        /<(p|div)(?:\s[^>]*)?>(?:\s|&nbsp;|<br\s*\/?>)*<\/\1>/i.test(html) ||
        /(?:<br\s*\/?>\s*){2,}/i.test(html);

      // If rich HTML is present, prefer it so lists, bold text and tables survive.
      // Some apps also provide shallow HTML wrappers while the text/plain payload
      // is the only place where blank lines still exist; for those, use the text.
      if (hasHtml) {
        if (hasBlankTextLines && !hasRichHtml && !hasExplicitHtmlSpacing) {
          event.preventDefault();
          editor.chain().focus().insertContent(plainTextToHtml(text || "")).run();
          return true;
        }
        return false;
      }

      if (text && text.includes("\n")) {
        event.preventDefault();
        editor.chain().focus().insertContent(plainTextToHtml(text)).run();
        return true;
      }

      for (let i = 0; i < items.length; i++) {
        if (items[i].type.startsWith("image/")) {
          event.preventDefault();
          const file = items[i].getAsFile();
          if (file) insertImage(file);
          return true;
        }
      }

      return false;
    };

    editor.setOptions({
      editorProps: {
        ...editor.options.editorProps,
        handlePaste,
        transformPastedHTML: (html: string) => {
          return preserveEmptyHtmlBlocks(preserveWhitespaceInHtml(html));
        },
        transformPastedText: (text: string) =>
          text.split("\n").map((line) => preserveSpaces(line)).join("\n"),
      },
    });
  }, [editor, insertImage]);

  const handleImageUploadClick = useCallback(() => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = "image/*";
    input.onchange = (e) => {
      const file = (e.target as HTMLInputElement).files?.[0];
      if (file) insertImage(file);
    };
    input.click();
  }, [insertImage]);

  if (!editor) return null;

  return (
    <div className={cn("rich-editor-wrapper", className)}>
      {/* Toolbar */}
      <div className="rich-editor-toolbar">
        <ToolbarButtons editor={editor} onImageClick={handleImageUploadClick} />
        {uploading && <Loader2 className="h-3.5 w-3.5 animate-spin text-muted-foreground ml-1" />}
      </div>

      {/* Floating selection toolbar (Notion-style) */}
      <BubbleMenu
        editor={editor}
        className="rich-editor-bubble"
        options={{ placement: "top", offset: 8 }}
        shouldShow={({ editor, state }) => {
          // Show only when there is a non-empty text selection
          const { empty, from, to } = state.selection;
          if (empty || from === to) return false;
          // Don't show inside images / non-text nodes
          return editor.isEditable;
        }}
      >
        <ToolbarButtons editor={editor} />
      </BubbleMenu>

      {/* Editor */}
      <EditorContent editor={editor} />
    </div>
  );
}

function RichTextarea({ readOnly, ...props }: RichTextareaProps) {
  if (readOnly) {
    return (
      <div className={cn("rich-editor-wrapper readonly", props.className)}>
        <ReadOnlyRichContent html={props.value || ""} placeholder={props.placeholder} />
      </div>
    );
  }
  return <EditableRichTextarea {...props} />;
}

export { RichTextarea };
export { prepareRichHtmlForDisplay, stripGeneratedSpacers };
