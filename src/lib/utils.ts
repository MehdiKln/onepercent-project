import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

/**
 * Format a date/timestamp to UTC date string (YYYY-MM-DD)
 * Matches Hyperliquid's UTC timezone
 */
export function toLocalDateString(date: Date | number): string {
  const d = typeof date === 'number' ? new Date(date) : date;
  return d.toISOString().slice(0, 10);
}

/**
 * Get UTC date string from a local calendar Date object
 * Converts local midnight to the displayed date label
 */
export function calendarDateToString(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}
