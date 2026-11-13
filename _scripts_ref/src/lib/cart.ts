"use client";

import { useSyncExternalStore } from "react";

export type CartItem = {
  key: string;
  partNumber: string;
  partName: string;
  categoryName: string;
  image: string | null;
  imageAlt: string;
  qty: number;
};

export type AddCartItem = {
  id: string;
  partNumber: string;
  partName: string;
  categoryName?: string;
  image?: string | null;
  imageAlt?: string;
};

const CART_KEY = "danni-parts-cart";
const EMPTY: CartItem[] = [];

const listeners = new Set<() => void>();
let cachedRaw: string | null | undefined;
let cachedItems: CartItem[] = EMPTY;
let isOpen = false;

const notify = () => listeners.forEach((l) => l());

function readItems(): CartItem[] {
  const raw = localStorage.getItem(CART_KEY);
  if (raw === cachedRaw) return cachedItems;
  cachedRaw = raw;
  try {
    const parsed = raw ? JSON.parse(raw) : [];
    cachedItems = Array.isArray(parsed) ? parsed : EMPTY;
  } catch {
    cachedItems = EMPTY;
  }
  return cachedItems;
}

function writeItems(items: CartItem[]) {
  localStorage.setItem(CART_KEY, JSON.stringify(items));
  notify();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  const onStorage = (e: StorageEvent) => {
    if (e.key === CART_KEY) listener();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

export function openCart() {
  isOpen = true;
  notify();
}

export function closeCart() {
  isOpen = false;
  notify();
}

export function addCartItem(item: AddCartItem) {
  const key = String(item.id);
  const items = readItems();
  const next = items.some((i) => i.key === key)
    ? items.map((i) => (i.key === key ? { ...i, qty: i.qty + 1 } : i))
    : [
        ...items,
        {
          key,
          partNumber: item.partNumber,
          partName: item.partName,
          categoryName: item.categoryName || "",
          image: item.image ?? null,
          imageAlt: item.imageAlt || item.partName,
          qty: 1,
        },
      ];
  writeItems(next);
  openCart();
}

export function updateCartQty(key: string, delta: number) {
  writeItems(readItems().map((i) => (i.key === key ? { ...i, qty: i.qty + delta } : i)).filter((i) => i.qty > 0));
}

export function clearCart() {
  writeItems([]);
}

export function usePartsCart() {
  const items = useSyncExternalStore(subscribe, readItems, () => EMPTY);
  const open = useSyncExternalStore(subscribe, () => isOpen, () => false);
  const totalCount = items.reduce((sum, i) => sum + i.qty, 0);
  return { items, totalCount, isOpen: open };
}
