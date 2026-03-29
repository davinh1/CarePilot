"use client";

import { useRef, useState } from "react";
import { UploadCloud } from "lucide-react";
import { cn } from "@/lib/utils";

export default function FileUploadDropzone({
  title,
  description,
  onFilesSelected,
  disabled,
  multiple = true,
  accept = ".pdf,.txt,.md,text/plain,application/pdf",
}: {
  title: string;
  description: string;
  onFilesSelected: (files: File[]) => void;
  disabled?: boolean;
  multiple?: boolean;
  accept?: string;
}) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [dragging, setDragging] = useState(false);

  const handleFiles = (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0 || disabled) {
      return;
    }
    onFilesSelected(Array.from(fileList));
  };

  return (
    <div
      className={cn(
        "rounded-[24px] border border-dashed px-5 py-6 transition",
        dragging
          ? "border-[color:var(--accent)] bg-[color:var(--accent-soft)]/50"
          : "border-[color:var(--line)] bg-white/55",
        disabled && "opacity-60",
      )}
      onDragOver={(event) => {
        event.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={(event) => {
        event.preventDefault();
        setDragging(false);
        handleFiles(event.dataTransfer.files);
      }}
    >
      <input
        ref={inputRef}
        type="file"
        className="hidden"
        multiple={multiple}
        accept={accept}
        onChange={(event) => {
          handleFiles(event.target.files);
          event.currentTarget.value = "";
        }}
      />

      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div className="flex items-start gap-3">
          <div className="rounded-2xl bg-[color:var(--accent-soft)] p-3 text-[color:var(--accent)]">
            <UploadCloud className="h-5 w-5" />
          </div>
          <div>
            <p className="text-sm font-semibold text-[color:var(--foreground)]">{title}</p>
            <p className="mt-1 text-sm leading-6 text-[color:var(--muted)]">{description}</p>
          </div>
        </div>

        <button
          type="button"
          className="secondary-btn"
          disabled={disabled}
          onClick={() => inputRef.current?.click()}
        >
          Choose files
        </button>
      </div>
    </div>
  );
}
