import React, { useState, useEffect } from 'react';
import { ArrowRight, Sun, Moon, Menu, X } from 'lucide-react';
import iconImg from '../../assets/aivarion-icon.png';
import { useTheme } from '../../context/ThemeContext';

interface NavbarProps {
  currentPath?: string;
  onNavigate?: (path: string) => void;
}

export const Navbar: React.FC<NavbarProps> = ({ currentPath = '/', onNavigate }) => {
  const { theme, toggleTheme } = useTheme();
  const [isMenuOpen, setIsMenuOpen] = useState(false);

  // Close menu on Escape key
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsMenuOpen(false);
      }
    };
    if (isMenuOpen) {
      window.addEventListener('keydown', handleKeyDown);
    }
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isMenuOpen]);

  const handleNavClick = (e: React.MouseEvent<HTMLAnchorElement>, target: string) => {
    if (onNavigate) {
      e.preventDefault();
      setIsMenuOpen(false);
      onNavigate(target);
    } else {
      setIsMenuOpen(false);
      window.location.href = target;
    }
  };

  return (
    <header className="fixed top-0 left-0 right-0 z-50 transition-all duration-300 bg-white/90 dark:bg-[#0B0B0B]/80 backdrop-blur-md border-b border-zinc-200/80 dark:border-zinc-800/60 shadow-sm dark:shadow-none">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-20 flex items-center justify-between">
        {/* Left: Brand Identity / Header Icon Mark */}
        <a
          href="/"
          onClick={(e) => handleNavClick(e, '/')}
          className="flex items-center gap-3 group focus:outline-none focus:ring-2 focus:ring-[#FF2DA8] rounded-lg p-1 shrink-0"
          aria-label="AIVARION Home"
        >
          <img
            src={iconImg}
            alt="AIVARION"
            className="h-9 w-auto object-contain transition-transform duration-300 group-hover:scale-105"
          />
          <span className="font-bold text-lg tracking-wider text-zinc-900 dark:text-white font-display hidden sm:inline-block">
            AIVARION
          </span>
        </a>

        {/* Right: Grouped Navigation Links, Theme Toggle, and Try CTA */}
        <div className="flex items-center gap-3 sm:gap-5 lg:gap-8 shrink-0">
          {/* Desktop Navigation Links (Visible >= 900px) */}
          <nav aria-label="Main Navigation" className="hidden min-[900px]:flex items-center gap-5 lg:gap-8 text-sm font-medium text-zinc-600 dark:text-zinc-300">
            <a
              href="/#features"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-zinc-900 dark:hover:text-white transition-colors py-1 focus:outline-none focus:ring-1 focus:ring-[#FF2DA8] rounded"
            >
              <span>Capabilities</span>
              <span className="sr-only"> (opens in a new tab)</span>
            </a>
            <a
              href="/#how-it-works"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-zinc-900 dark:hover:text-white transition-colors py-1 focus:outline-none focus:ring-1 focus:ring-[#FF2DA8] rounded"
            >
              <span>How It Works</span>
              <span className="sr-only"> (opens in a new tab)</span>
            </a>
            <a
              href="/#modes"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-zinc-900 dark:hover:text-white transition-colors py-1 focus:outline-none focus:ring-1 focus:ring-[#FF2DA8] rounded"
            >
              <span>Inference Modes</span>
              <span className="sr-only"> (opens in a new tab)</span>
            </a>
          </nav>

          {/* Mobile Menu Toggle Button (Visible < 900px) */}
          <button
            type="button"
            onClick={() => setIsMenuOpen((prev) => !prev)}
            aria-expanded={isMenuOpen}
            aria-controls="mobile-nav-menu"
            aria-label={isMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            className="min-[900px]:hidden p-2 rounded-lg border transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-[#FF2DA8] bg-zinc-100 dark:bg-zinc-900/90 border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-white hover:border-[#FF2DA8]/50 shadow-sm"
          >
            {isMenuOpen ? (
              <X className="w-5 h-5" />
            ) : (
              <Menu className="w-5 h-5" />
            )}
          </button>

          {/* Theme Toggle Button */}
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
            title={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
            className="p-2 rounded-full border transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-[#FF2DA8] bg-zinc-100 dark:bg-zinc-900/90 border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-white hover:border-[#FF2DA8]/50 shadow-sm"
          >
            {theme === 'dark' ? (
              <Sun className="w-4 h-4 text-amber-400 transition-transform hover:rotate-45" />
            ) : (
              <Moon className="w-4 h-4 text-[#FF2DA8] transition-transform hover:-rotate-12" />
            )}
          </button>

          {/* Try AIVARION Action Button */}
          <a
            href="/app"
            onClick={(e) => handleNavClick(e, '/app')}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full text-sm font-semibold text-white bg-[#FF2DA8] hover:bg-[#E02094] transition-all duration-300 shadow-lg shadow-[#FF2DA8]/25 hover:shadow-[#FF2DA8]/40 hover:-translate-y-0.5 active:translate-y-0 focus:outline-none focus:ring-2 focus:ring-[#FF2DA8] focus:ring-offset-2 focus:ring-offset-white dark:focus:ring-offset-[#0B0B0B]"
            aria-label="Try AIVARION Workspace Application"
          >
            <span>Try AIVARION</span>
            <ArrowRight className="w-4 h-4" />
          </a>
        </div>
      </div>

      {/* Mobile Collapsible Navigation Menu (< 900px) */}
      {isMenuOpen && (
        <nav
          id="mobile-nav-menu"
          aria-label="Mobile Navigation"
          className="min-[900px]:hidden px-4 pt-3 pb-5 bg-white/95 dark:bg-[#0B0B0B]/95 backdrop-blur-md border-b border-zinc-200 dark:border-zinc-800 flex flex-col gap-3 shadow-lg"
        >
          <a
            href="/#features"
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => setIsMenuOpen(false)}
            className="px-3 py-2 rounded-md text-base font-medium text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors focus:outline-none focus:ring-1 focus:ring-[#FF2DA8]"
          >
            <span>Capabilities</span>
            <span className="sr-only"> (opens in a new tab)</span>
          </a>
          <a
            href="/#how-it-works"
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => setIsMenuOpen(false)}
            className="px-3 py-2 rounded-md text-base font-medium text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors focus:outline-none focus:ring-1 focus:ring-[#FF2DA8]"
          >
            <span>How It Works</span>
            <span className="sr-only"> (opens in a new tab)</span>
          </a>
          <a
            href="/#modes"
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => setIsMenuOpen(false)}
            className="px-3 py-2 rounded-md text-base font-medium text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors focus:outline-none focus:ring-1 focus:ring-[#FF2DA8]"
          >
            <span>Inference Modes</span>
            <span className="sr-only"> (opens in a new tab)</span>
          </a>
        </nav>
      )}
    </header>
  );
};
