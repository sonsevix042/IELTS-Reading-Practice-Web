import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatDurationMinutes(seconds: number): string {
  const mins = Math.round(seconds / 60);
  return `${mins} phút`;
}