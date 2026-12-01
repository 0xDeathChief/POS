
"use client";

import { Menu } from "lucide-react";

type HeaderProps = {
  title: string;
  description: string;
  onMenuClick: () => void;
};

export default function Header({
  title,
  description,
  onMenuClick,
}: HeaderProps) {
  return (
    <header className="app-topbar">
      <div className="app-topbar-left">
        <button
          type="button"
          className="app-mobile-menu"
          onClick={onMenuClick}
          aria-label="Open navigation"
        >
          <Menu size={22} />
        </button>

        <div>
          <h1 className="app-page-title">{title}</h1>
          <p className="app-page-description">
            {description}
          </p>
        </div>
      </div>
    </header>
  );
}
