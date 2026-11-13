"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { closeCart, updateCartQty, usePartsCart } from "@/lib/cart";

const noopSubscribe = () => () => {};

function CloseIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 18 18" fill="none" aria-hidden="true">
      <path d="M4 4l10 10M14 4L4 14" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

function MinusIcon() {
  return (
    <svg viewBox="0 0 18 18" fill="none" aria-hidden="true">
      <path d="M3.5 9h11" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

function PlusIcon() {
  return (
    <svg viewBox="0 0 18 18" fill="none" aria-hidden="true">
      <path d="M9 3.5v11M3.5 9h11" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

function ArrowIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path d="M3 8h10m0 0L9.5 4.5M13 8l-3.5 3.5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export default function CartDrawer() {
  const { items, totalCount, isOpen } = usePartsCart();
  const isClient = useSyncExternalStore(noopSubscribe, () => true, () => false);

  useEffect(() => {
    if (!isOpen) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeCart();
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previous;
      document.removeEventListener("keydown", onKey);
    };
  }, [isOpen]);

  if (!isClient) return null;

  return createPortal(
    <div className={`pd-fpd_cart_overlay ${isOpen ? "pd-fpd_cart_overlay_open" : ""}`} aria-hidden={!isOpen}>
      <button type="button" className="pd-fpd_cart_backdrop" onClick={closeCart} aria-label="Close cart" />
      <aside className="pd-fpd_cart_drawer" role="dialog" aria-label="Cart">
        <div className="pd-fpd_cart_header">
          <h2 className="pd-fpd_cart_title">Cart</h2>
          <button type="button" className="pd-fpd_cart_close" onClick={closeCart} aria-label="Close cart">
            <CloseIcon />
          </button>
        </div>
        <div className="pd-fpd_cart_body">
          {items.length === 0 ? (
            <p className="pd-fpd_cart_empty">Your cart is empty.</p>
          ) : (
            items.map((item) => (
              <div key={item.key} className="pd-fpd_cart_item">
                <div className="pd-fpd_cart_thumb">
                  {item.image && <Image src={item.image} alt={item.imageAlt} fill sizes="56px" className="pd-fpd_cart_thumb_img" />}
                </div>
                <div className="pd-fpd_cart_info">
                  <h3 className="pd-fpd_cart_name">{item.partName}</h3>
                  <p className="pd-fpd_cart_partno">{item.partNumber}</p>
                  <div className="pd-fpd_cart_stepper">
                    <button
                      type="button"
                      className="pd-fpd_cart_step_btn"
                      onClick={() => updateCartQty(item.key, -1)}
                      aria-label={`Decrease quantity of ${item.partName}`}
                    >
                      <MinusIcon />
                    </button>
                    <span className="pd-fpd_cart_qty">{item.qty}</span>
                    <button
                      type="button"
                      className="pd-fpd_cart_step_btn"
                      onClick={() => updateCartQty(item.key, 1)}
                      aria-label={`Increase quantity of ${item.partName}`}
                    >
                      <PlusIcon />
                    </button>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
        <div className="pd-fpd_cart_footer">
          <p className="pd-fpd_cart_total">
            Total Parts <span>{totalCount}</span>
          </p>
          {items.length > 0 ? (
            <Link href="/parts-enquiry" className="pd-fpd_cart_download" onClick={closeCart}>
              Confirm List
              <ArrowIcon />
            </Link>
          ) : (
            <button type="button" className="pd-fpd_cart_download" disabled>
              Confirm List
              <ArrowIcon />
            </button>
          )}
        </div>
      </aside>
    </div>,
    document.body,
  );
}
