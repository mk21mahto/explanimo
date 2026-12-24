"use client";

import { ArrowUp } from "lucide-react";
import { useState } from "react";

export function ChatBox({ placeholder, onSend }: { placeholder: string; onSend: (text: string) => void }) {
  const [text, setText] = useState("");
  return (
    <form className="flex items-center rounded-lg border border-line bg-field pr-1.5 focus-within:border-brand"
      onSubmit={(event) => {
        event.preventDefault();
        if (!text.trim()) return;
        onSend(text.trim());
        setText("");
      }}>
      <input value={text} onChange={(event) => setText(event.target.value)} aria-label={placeholder} placeholder={placeholder}
        className="h-11 min-w-0 lg:h-9 flex-1 bg-transparent pl-3.5 text-[13px] outline-none placeholder:text-muted" />
      <button type="submit" aria-label="Send" className="grid size-10 place-items-center rounded-md hover:bg-line lg:size-7"><ArrowUp size={15} /></button>
    </form>
  );
}
