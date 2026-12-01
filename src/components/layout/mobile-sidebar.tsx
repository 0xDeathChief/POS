
"use client";

import Sidebar from "./sidebar";

type MobileSidebarProps = {
  open: boolean;
  onClose: () => void;
};

export default function MobileSidebar({
  open,
  onClose,
}: MobileSidebarProps) {
  if (!open) return null;

  return (
    <>
      <button
        type="button"
        className="app-sidebar-overlay"
        onClick={onClose}
        aria-label="Close navigation"
      />

      <Sidebar
        mobileOpen={open}
        onClose={onClose}
      />
    </>
  );
}
