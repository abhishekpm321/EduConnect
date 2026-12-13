
"use client";

import * as React from "react";
import { cn } from "cn";
import { XIcon } from "lucide-react";

const SheetContext = React.createContext(null);

function useSheet() {
  const context = React.useContext(SheetContext);

  if (!context) {
    throw new Error("Sheet components must be used inside Sheet");
  }

  return context;
}

function Sheet({
  open: controlledOpen,
  defaultOpen = false,
  onOpenChange,
  children,
  ...props
}) {
  const [internalOpen, setInternalOpen] = React.useState(defaultOpen);
  const open = controlledOpen ?? internalOpen;

  const setOpen = React.useCallback(
    (value) => {
      if (controlledOpen === undefined) setInternalOpen(value);
      onOpenChange?.(value);
    },
    [controlledOpen, onOpenChange]
  );

  return (
    <SheetContext.Provider value={{ open, setOpen }}>
      <div data-slot="sheet" {...props}>
        {children}
      </div>
    </SheetContext.Provider>
  );
}

function SheetTrigger({ onClick, ...props }) {
  const { open, setOpen } = useSheet();

  return (
    <button
      type="button"
      data-slot="sheet-trigger"
      aria-expanded={open}
      onClick={(event) => {
        onClick?.(event);
        if (!event.defaultPrevented) setOpen(true);
      }}
      {...props}
    />
  );
}

function SheetClose({ onClick, ...props }) {
  const { setOpen } = useSheet();

  return (
    <button
      type="button"
      data-slot="sheet-close"
      onClick={(event) => {
        onClick?.(event);
        if (!event.defaultPrevented) setOpen(false);
      }}
      {...props}
    />
  );
}

function SheetPortal({ children }) {
  return <>{children}</>;
}

function SheetOverlay({ className, onClick, ...props }) {
  const { setOpen } = useSheet();

  return (
    <div
      data-slot="sheet-overlay"
      className={cn(
        "fixed inset-0 z-50 bg-black/10 backdrop-blur-[2px] transition-opacity duration-150",
        className
      )}
      onClick={(event) => {
        onClick?.(event);
        if (!event.defaultPrevented) setOpen(false);
      }}
      {...props}
    />
  );
}

function SheetContent({
  className,
  children,
  side = "right",
  showCloseButton = true,
  ...props
}) {
  const { open, setOpen } = useSheet();

  React.useEffect(() => {
    if (!open) return;

    const handleEscape = (event) => {
      if (event.key === "Escape") setOpen(false);
    };

    document.addEventListener("keydown", handleEscape);

    return () => {
      document.removeEventListener("keydown", handleEscape);
    };
  }, [open, setOpen]);

  if (!open) return null;

  const sideClasses = {
    right:
      "inset-y-0 right-0 h-full w-3/4 border-l sm:max-w-sm",
    left:
      "inset-y-0 left-0 h-full w-3/4 border-r sm:max-w-sm",
    top:
      "inset-x-0 top-0 h-auto border-b",
    bottom:
      "inset-x-0 bottom-0 h-auto border-t",
  };

  return (
    <SheetPortal>
      <div className="fixed inset-0 z-50">
        <SheetOverlay />

        <div
          role="dialog"
          aria-modal="true"
          data-slot="sheet-content"
          data-side={side}
          className={cn(
            "fixed z-50 flex flex-col gap-4 bg-popover bg-clip-padding text-sm text-popover-foreground shadow-lg outline-none transition duration-200 ease-in-out animate-in fade-in-0",
            sideClasses[side] || sideClasses.right,
            className
          )}
          onClick={(event) => event.stopPropagation()}
          {...props}
        >
          {children}

          {showCloseButton && (
            <SheetClose
              className="absolute right-3 top-3 inline-flex size-7 items-center justify-center rounded-md opacity-70 transition-opacity hover:bg-muted hover:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <XIcon className="size-4" />
              <span className="sr-only">Close</span>
            </SheetClose>
          )}
        </div>
      </div>
    </SheetPortal>
  );
}

function SheetHeader({ className, ...props }) {
  return (
    <div
      data-slot="sheet-header"
      className={cn("flex flex-col gap-0.5 p-4", className)}
      {...props}
    />
  );
}

function SheetFooter({ className, ...props }) {
  return (
    <div
      data-slot="sheet-footer"
      className={cn("mt-auto flex flex-col gap-2 p-4", className)}
      {...props}
    />
  );
}

function SheetTitle({ className, ...props }) {
  return (
    <h2
      data-slot="sheet-title"
      className={cn(
        "font-heading text-base font-medium text-foreground",
        className
      )}
      {...props}
    />
  );
}

function SheetDescription({ className, ...props }) {
  return (
    <p
      data-slot="sheet-description"
      className={cn("text-sm text-muted-foreground", className)}
      {...props}
    />
  );
}

export {
  Sheet,
  SheetTrigger,
  SheetClose,
  SheetContent,
  SheetHeader,
  SheetFooter,
  SheetTitle,
  SheetDescription,
};
