"use client";

import { useEffect } from "react";
import { useEditor, EditorContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import {
  Table,
  TableRow,
  TableHeader,
  TableCell,
} from "@tiptap/extension-table";
import TextAlign from "@tiptap/extension-text-align";

import Letterhead from "./letterhead";
import "./invoice-document-editor.css";

type Props = {
  content: string;
  onChange: (html: string) => void;
  serialNo?: string | number;
  refNo?: string;
  date?: string;
  businessName?: string;
  phone?: string;
  email?: string;
  address?: string;
  website?: string;
};

export default function InvoiceDocumentEditor({
  content,
  onChange,
  serialNo = "",
  refNo = "",
  date = "",
  businessName = "Marvellous Engineers",
  phone = "",
  email = "",
  address = "",
  website = "",
}: Props) {
  const editor = useEditor({
    extensions: [
      StarterKit,
      TextAlign.configure({
        types: ["heading", "paragraph"],
      }),
      Table.configure({
        resizable: true,
      }),
      TableRow,
      TableHeader,
      TableCell,
    ],
    content,
    immediatelyRender: false,
    onUpdate: ({ editor }) => {
      onChange(editor.getHTML());
    },
    editorProps: {
      attributes: {
        class: "invoice-editor-content",
      },
    },
  });

  useEffect(() => {
    if (!editor) return;

    if (editor.getHTML() !== content) {
      editor.commands.setContent(content, {
        emitUpdate: false,
      });
    }
  }, [editor, content]);

  if (!editor) {
    return (
      <div className="p-6 text-center text-slate-400">
        Loading document editor...
      </div>
    );
  }

  return (
    <div className="invoice-editor">
      {/* Editor toolbar */}
      <div className="invoice-editor-toolbar">
        <button
          type="button"
          onClick={() => editor.chain().focus().toggleBold().run()}
          className={editor.isActive("bold") ? "active" : ""}
        >
          <strong>B</strong>
        </button>

        <button
          type="button"
          onClick={() => editor.chain().focus().toggleItalic().run()}
          className={editor.isActive("italic") ? "active" : ""}
        >
          <em>I</em>
        </button>

        <button
          type="button"
          onClick={() => editor.chain().focus().toggleUnderline().run()}
          className={editor.isActive("underline") ? "active" : ""}
        >
          <u>U</u>
        </button>

        <span className="toolbar-divider" />

        <button
          type="button"
          onClick={() => editor.chain().focus().setTextAlign("left").run()}
          className={editor.isActive({ textAlign: "left" }) ? "active" : ""}
        >
          Left
        </button>

        <button
          type="button"
          onClick={() => editor.chain().focus().setTextAlign("center").run()}
          className={editor.isActive({ textAlign: "center" }) ? "active" : ""}
        >
          Center
        </button>

        <button
          type="button"
          onClick={() => editor.chain().focus().setTextAlign("right").run()}
          className={editor.isActive({ textAlign: "right" }) ? "active" : ""}
        >
          Right
        </button>

        <span className="toolbar-divider" />

        <button
          type="button"
          onClick={() =>
            editor.chain().focus().insertTable({
              rows: 2,
              cols: 7,
              withHeaderRow: true,
            }).run()
          }
        >
          + Table
        </button>

        <button
          type="button"
          onClick={() => editor.chain().focus().addRowAfter().run()}
          disabled={!editor.can().addRowAfter()}
        >
          + Row
        </button>

        <button
          type="button"
          onClick={() => editor.chain().focus().addColumnAfter().run()}
          disabled={!editor.can().addColumnAfter()}
        >
          + Column
        </button>

        <button
          type="button"
          onClick={() => editor.chain().focus().deleteRow().run()}
          disabled={!editor.can().deleteRow()}
        >
          − Row
        </button>

        <button
          type="button"
          onClick={() => editor.chain().focus().deleteColumn().run()}
          disabled={!editor.can().deleteColumn()}
        >
          − Column
        </button>

        <button
          type="button"
          onClick={() => editor.chain().focus().undo().run()}
          disabled={!editor.can().undo()}
        >
          Undo
        </button>

        <button
          type="button"
          onClick={() => editor.chain().focus().redo().run()}
          disabled={!editor.can().redo()}
        >
          Redo
        </button>
      </div>

      {/* CSS Letterhead */}
      <Letterhead
        serialNo={serialNo}
        refNo={refNo}
        date={date}
        businessName={businessName}
        phone={phone}
        email={email}
        address={address}
        website={website}
      >
        <EditorContent editor={editor} />
      </Letterhead>
    </div>
  );
}
