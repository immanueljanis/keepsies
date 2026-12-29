"use client";

import { useEffect } from "react";
import { toast } from "@/components/ui/toaster";

/** Something went wrong while the screen still works. When there is nothing else to show, use a Notice. */
export function Problem({ text }: { text: string | null }) {
  useEffect(() => (text ? toast(text) : undefined), [text]);
  return null;
}
