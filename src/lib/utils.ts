import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import type { MonthKey, DateString } from './types';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/** Generate a unique ID */
export function uid(): string {
  return Math.random().toString(36).substring(2, 11) + Date.now().toString(36);
}

/** Parse YYYY-MM to { year, month } */
export function parseMonth(mk: MonthKey): { year: number; month: number } {
  const [y, m] = mk.split('-').map(Number);
  return { year: y, month: m };
}

/** Format { year, month } to YYYY-MM */
export function toMonthKey(year: number, month: number): MonthKey {
  return `${year}-${String(month).padStart(2, '0')}`;
}

/** Get all months between two MonthKeys inclusive */
export function getMonthRange(start: MonthKey, end: MonthKey): MonthKey[] {
  const s = parseMonth(start);
  const e = parseMonth(end);
  const months: MonthKey[] = [];
  let y = s.year;
  let m = s.month;
  while (y < e.year || (y === e.year && m <= e.month)) {
    months.push(toMonthKey(y, m));
    m++;
    if (m > 12) { m = 1; y++; }
  }
  return months;
}

/** Convert DateString to MonthKey */
export function dateToMonth(date: DateString): MonthKey {
  return date.substring(0, 7);
}

/** Format MonthKey for display: "Jan 2020" */
export function formatMonth(mk: MonthKey): string {
  const { year, month } = parseMonth(mk);
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
    'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  return `${months[month - 1]} ${year}`;
}

/** Format DateString for display */
export function formatDate(ds: DateString): string {
  const d = new Date(ds + 'T00:00:00');
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

/** Format currency for INR */
export function formatCurrency(amount: number | null | undefined): string {
  if (amount == null) return '—';
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount);
}

/** Format currency with decimals */
export function formatCurrencyPrecise(amount: number | null | undefined): string {
  if (amount == null) return '—';
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

/** Format percentage */
export function formatPercent(value: number | null | undefined): string {
  if (value == null) return '—';
  return `${value >= 0 ? '+' : ''}${value.toFixed(2)}%`;
}

/** Format number with commas */
export function formatNumber(n: number, decimals = 2): string {
  return new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(n);
}

/** Compare two MonthKeys */
export function compareMonths(a: MonthKey, b: MonthKey): number {
  return a.localeCompare(b);
}

/** Compare two DateStrings */
export function compareDates(a: DateString, b: DateString): number {
  return a.localeCompare(b);
}

/** Get first day of month as DateString */
export function monthToDate(mk: MonthKey): DateString {
  return `${mk}-01`;
}

/** Get last day of month as DateString */
export function monthEndDate(mk: MonthKey): DateString {
  const { year, month } = parseMonth(mk);
  const lastDay = new Date(year, month, 0).getDate();
  return `${mk}-${String(lastDay).padStart(2, '0')}`;
}

/** Calculate months between two dates */
export function monthsBetween(start: DateString, end: DateString): number {
  const s = new Date(start);
  const e = new Date(end);
  return (e.getFullYear() - s.getFullYear()) * 12 + (e.getMonth() - s.getMonth());
}

/** Get today as DateString */
export function today(): DateString {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
