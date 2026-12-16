"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

import type { CommerceProduct } from "./CommerceProvider";
import { useCommerce } from "./CommerceProvider";

interface CartActionProps {
  product: CommerceProduct;
  quantity?: number;
  className?: string;
  inCartClassName?: string;
  children: ReactNode;
  inCartChildren?: ReactNode;
  disabled?: boolean;
  ariaLabel?: string;
  unavailableChildren?: ReactNode;
}

export default function CartAction({
  product,
  quantity = 1,
  className,
  inCartClassName,
  children,
  inCartChildren = "View in cart",
  disabled = false,
  ariaLabel,
  unavailableChildren,
}: CartActionProps) {
  const { addToCart, isInCart, getStock, getCartLimit, cartBusy, hydrated } = useCommerce();
  const { soldOut, comingSoon } = getStock(product.slug);
  const maximum = getCartLimit(product.slug);
  const inCart = isInCart(product.slug);

  if (comingSoon) {
    return (
      <button
        type="button"
        disabled
        aria-label={`${product.name} is coming soon`}
        className={cn(
          className,
          "cursor-not-allowed border border-[#967C55]/50 bg-[#eee5d8] text-[#644422] hover:bg-[#eee5d8] hover:text-[#644422] active:bg-[#eee5d8] disabled:opacity-100",
        )}
      >
        Coming Soon
      </button>
    );
  }

  if (inCart) {
    return (
      <Link
        aria-label={`View ${product.name} in cart`}
        className={inCartClassName ?? className}
        href="/cart"
      >
        {inCartChildren}
      </Link>
    );
  }

  return (
    <button
      aria-label={soldOut ? `${product.name} is sold out` : maximum === 0 ? `Stock limit reached for ${product.name}` : ariaLabel}
      className={className}
      disabled={disabled || soldOut || cartBusy || !hydrated || quantity > maximum}
      onClick={() => addToCart(product, quantity)}
      type="button"
    >
      {soldOut ? unavailableChildren ?? "Sold Out" : maximum === 0 ? unavailableChildren ?? "Stock limit reached" : children}
    </button>
  );
}
