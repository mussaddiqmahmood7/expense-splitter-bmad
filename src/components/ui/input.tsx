import type { InputHTMLAttributes } from "react";

export function Input({ className = "", ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      className={`min-h-11 w-full rounded-md border border-border bg-background px-3 text-[15px] ` +
        `aria-[invalid=true]:border-destructive focus-visible:outline-2 focus-visible:outline-primary ${className}`}
      {...props}
    />
  );
}
