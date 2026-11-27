import { cva, type VariantProps } from "class-variance-authority";
import type { HTMLAttributes } from "react";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-xs font-medium leading-tight whitespace-nowrap",
  {
    variants: {
      variant: {
        neutral: "border-[#E4E2DC] bg-[#F7F6F2] text-[#4B5565]",
        teal: "border-[#B8D8D6] bg-[#ECF4F3] text-[#0F5C5C]",
        burgundy: "border-[#E5C6CA] bg-[#F8ECEE] text-[#8C2D38]",
        emerald: "border-[#B7DFCC] bg-[#ECF8F1] text-[#136F46]",
        amber: "border-[#F1D59B] bg-[#FEF6E6] text-[#9A5B0B]",
      },
    },
    defaultVariants: {
      variant: "neutral",
    },
  },
);

export interface BadgeProps
  extends HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />;
}
