"use client";

import { useState, useCallback } from "react";

const MAX_SIZE_MB = 4;
const MAX_WIDTH_PX = 1920;
const JPEG_QUALITY = 0.85;

interface UseImageCompressionReturn {
  compress: (file: File) => Promise<File | null>;
  compressing: boolean;
  error: string | null;
}

export function useImageCompression(): UseImageCompressionReturn {
  const [compressing, setCompressing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const compress = useCallback(async (file: File): Promise<File | null> => {
    setError(null);

    if (!file.type.startsWith("image/")) {
      setError("Only image files are supported.");
      return null;
    }

    setCompressing(true);

    try {
      // Dynamically import to avoid SSR issues
      const imageCompression = (await import("browser-image-compression"))
        .default;

      const compressed = await imageCompression(file, {
        maxSizeMB: MAX_SIZE_MB,
        maxWidthOrHeight: MAX_WIDTH_PX,
        initialQuality: JPEG_QUALITY,
        useWebWorker: true,
      });

      if (compressed.size > MAX_SIZE_MB * 1024 * 1024) {
        setError(`Image is too large even after compression (max ${MAX_SIZE_MB}MB).`);
        return null;
      }

      return new File([compressed], file.name, { type: "image/jpeg" });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Compression failed.";
      setError(msg);
      return null;
    } finally {
      setCompressing(false);
    }
  }, []);

  return { compress, compressing, error };
}
