"use client";

import { createContext, useContext, useState, type ReactNode } from "react";
import { PostModal } from "@/components/posts/PostModal";

type PostType = "flex" | "roast" | "ask";

interface OpenOptions {
  initialTitle?: string;
  initialType?: PostType;
}

interface PostModalCtx {
  open: (options?: OpenOptions | string) => void;
}

const PostModalContext = createContext<PostModalCtx | null>(null);

export function PostModalProvider({ children }: { children: ReactNode }) {
  const [isOpen, setIsOpen] = useState(false);
  const [initialTitle, setInitialTitle] = useState("");
  const [initialType, setInitialType] = useState<PostType | undefined>();

  function open(options?: OpenOptions | string) {
    if (typeof options === "string") {
      setInitialTitle(options);
      setInitialType(undefined);
    } else {
      setInitialTitle(options?.initialTitle ?? "");
      setInitialType(options?.initialType);
    }
    setIsOpen(true);
  }

  function close() {
    setIsOpen(false);
    setInitialTitle("");
    setInitialType(undefined);
  }

  return (
    <PostModalContext.Provider value={{ open }}>
      {children}
      {isOpen && <PostModal initialTitle={initialTitle} initialType={initialType} onClose={close} />}
    </PostModalContext.Provider>
  );
}

export function usePostModal() {
  const ctx = useContext(PostModalContext);
  if (!ctx) throw new Error("usePostModal must be used within PostModalProvider");
  return ctx;
}
