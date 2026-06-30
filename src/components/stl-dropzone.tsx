"use client";

import { useRef, useState } from "react";

export function StlDropzone({
  file,
  onFile,
  label,
  id,
}: {
  file: File | null;
  onFile: (file: File | null) => void;
  label: string;
  id: string;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [localError, setLocalError] = useState("");

  function acceptFile(next: File | null) {
    setLocalError("");
    if (!next) {
      onFile(null);
      return;
    }
    if (!next.name.toLowerCase().endsWith(".stl")) {
      setLocalError("Only .stl files are allowed");
      return;
    }
    if (next.size > 50 * 1024 * 1024) {
      setLocalError("File exceeds 50MB limit");
      return;
    }
    onFile(next);
  }

  function handleDragOver(e: React.DragEvent) {
    e.preventDefault();
    setDragging(true);
  }

  function handleDragLeave(e: React.DragEvent) {
    e.preventDefault();
    setDragging(false);
  }

  function handleDrop(e: React.DragEvent) {
    e.preventDefault();
    setDragging(false);
    acceptFile(e.dataTransfer.files[0] ?? null);
  }

  return (
    <div className="space-y-1">
      <p className="text-xs font-medium text-slate-600">{label}</p>
      <div
        role="button"
        tabIndex={0}
        onClick={() => inputRef.current?.click()}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") inputRef.current?.click();
        }}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        className={`cursor-pointer rounded-lg border-2 border-dashed px-4 py-5 text-center transition-colors ${
          dragging
            ? "border-teal-500 bg-teal-50"
            : file
              ? "border-teal-200 bg-teal-50/50"
              : "border-slate-200 bg-slate-50 hover:border-teal-300 hover:bg-teal-50/30"
        }`}
      >
        <input
          ref={inputRef}
          id={id}
          type="file"
          accept=".stl"
          className="hidden"
          onChange={(e) => acceptFile(e.target.files?.[0] ?? null)}
        />
        {file ? (
          <div className="space-y-1">
            <p className="text-sm font-medium text-teal-800">{file.name}</p>
            <p className="text-xs text-slate-500">
              {(file.size / 1024).toFixed(0)} KB · Drop or click to replace
            </p>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                acceptFile(null);
                if (inputRef.current) inputRef.current.value = "";
              }}
              className="mt-1 text-xs text-red-500 hover:text-red-700"
            >
              Remove
            </button>
          </div>
        ) : (
          <div className="space-y-1">
            <p className="text-sm font-medium text-slate-700">
              Drag & drop STL here
            </p>
            <p className="text-xs text-slate-500">or click to browse · .stl only</p>
          </div>
        )}
      </div>
      {localError && <p className="text-xs text-red-600">{localError}</p>}
    </div>
  );
}
