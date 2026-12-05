import type { DiscomfortLevel } from "@/types/health";

export const discomfortPresentation: Record<
  DiscomfortLevel,
  { label: string; buttonClass: string; badgeClass: string; bgClass?: string }
> = {
  1: {
    label: "Muy leve",
    buttonClass: "border-emerald-600 bg-emerald-600",
    bgClass: "bg-emerald-600/30",
    badgeClass: "border-emerald-200/60 bg-emerald-50 text-emerald-700",
  },
  2: {
    label: "Leve",
    buttonClass: "border-teal-600 bg-teal-600",
    bgClass: "bg-emerald-600/30",
    badgeClass: "border-teal-200/60 bg-teal-50 text-teal-700",
  },
  3: {
    label: "Moderado",
    buttonClass: "border-amber-500 bg-amber-500",
    badgeClass: "border-amber-200/60 bg-amber-50 text-amber-700",
    bgClass: "bg-amber-700/30",
  },
  4: {
    label: "Intenso",
    buttonClass: "border-orange-500 bg-orange-500",
    badgeClass: "border-orange-200/60 bg-orange-50 text-orange-700",
    bgClass: "bg-orange-400/30",
  },
  5: {
    label: "Muy intenso",
    buttonClass: "border-rose-600 bg-rose-600",
    badgeClass: "border-rose-200/60 bg-rose-50 text-rose-700",
    bgClass: "bg-rose-600/30",
  },
};
