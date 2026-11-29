import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { cn } from '@/lib/utils';
const MARK_SRC = '/android-chrome-192x192.png';
export function Logo({ className, compact = false }) {
    return (_jsxs("span", { className: cn('inline-flex items-center gap-2.5 text-sidebar-foreground', className), children: [_jsx(Mark, { className: "size-8" }), compact ? null : _jsx("span", { className: "font-serif text-[1.65rem] leading-none tracking-tight", children: "Saga" })] }));
}
export function Mark({ className }) {
    return (_jsx("img", { src: MARK_SRC, alt: "", width: 32, height: 32, decoding: "async", className: cn('size-8 shrink-0 rounded-lg', className) }));
}