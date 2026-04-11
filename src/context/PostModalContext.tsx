"use client";

import { createContext, useContext, useState, type ReactNode } from "react";
import { PostModal } from "@/components/posts/PostModal";

interface PostModalCtx {
  open: (initialTitle?: string) => void;
}

const PostModalContext = createContext<PostModalCtx | null>(null);

export function PostModalProvider({ children }: { children: ReactNode }) {
  const [isOpen, setIsOpen] = useState(false);
  const [initialTitle, setInitialTitle] = useState("");

  function open(title = "") {
    setInitialTitle(title);
    setIsOpen(true);
  }

  function close() {
    setIsOpen(false);
    setInitialTitle("");
  }

  return (
    <PostModalContext.Provider value={{ open }}>
      {children}
      {isOpen && <PostModal initialTitle={initialTitle} onClose={close} />}
    </PostModalContext.Provider>
  );
}

export function usePostModal() {
  const ctx = useContext(PostModalContext);
  if (!ctx) throw new Error("usePostModal must be used within PostModalProvider");
  return ctx;
}
