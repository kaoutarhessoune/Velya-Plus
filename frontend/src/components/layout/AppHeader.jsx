import { useEffect, useRef, useState, useCallback } from "react";
import { Link } from "react-router-dom";
import { useSidebar } from "./SidebarContext";
import UserDropdown from "./UserDropdown";

const AppHeader = ({ user, onLogout }) => {
  const [isApplicationMenuOpen, setApplicationMenuOpen] = useState(false);
  const { isMobileOpen, toggleSidebar, toggleMobileSidebar, isCollapsed } = useSidebar();
  const [searchTerm, setSearchTerm] = useState('');
  const inputRef = useRef(null);
  const appMenuRef = useRef(null);

  const handleToggle = useCallback(() => {
    if (window.innerWidth >= 768) {
      toggleSidebar();
    } else {
      toggleMobileSidebar();
    }
  }, [toggleSidebar, toggleMobileSidebar]);

  const toggleApplicationMenu = useCallback((e) => {
    e?.stopPropagation();
    setApplicationMenuOpen(prev => !prev);
  }, []);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (appMenuRef.current && !appMenuRef.current.contains(event.target)) {
        setApplicationMenuOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  return (
    <header className="sticky top-0 flex w-full bg-gray-50 border-gray-50 z-[99999] dark:border-black dark:bg-black lg:border-b">
      <div className="flex flex-col items-center justify-between flex-grow lg:flex-row lg:px-6">
        <div className="flex items-center justify-between w-full gap-2 px-3 py-3 border-b border-gray-200 dark:border-[#6df901] sm:gap-4 lg:justify-normal lg:border-b-0 lg:px-0 lg:py-4">
          <button
            className="items-center justify-center w-10 h-10 text-[#64FF07] border-[#64FF07] rounded-lg z-[99999] dark:border-[#64FF07] lg:flex dark:text-[#64FF07] lg:h-11 lg:w-11 lg:border"
            onClick={handleToggle}
            aria-label="Toggle Sidebar"
          >
            {isMobileOpen || !isCollapsed ? (
              <svg width="24" height="24" fill="none" xmlns="http://www.w3.org/2000/svg">
                {/* Icône de fermeture */}
                <path d="M6 18L18 6M6 6l12 12" stroke="currentColor" strokeWidth="2"/>
              </svg>
            ) : (
              <svg width="24" height="24" fill="none" xmlns="http://www.w3.org/2000/svg">
                {/* Icône de menu */}
                <path d="M4 6h16M4 12h16M4 18h16" stroke="currentColor" strokeWidth="2"/>
              </svg>
            )}
          </button>

          {!isCollapsed && (
            <Link to="/" className="lg:hidden">
              <img className="dark:hidden" src="./img/LogoVelyaModeClair.png" alt="Logo" />
              <img className="hidden dark:block" src="./img/logosDark.svg" alt="Logo" />
            </Link>
          )}

          <button
            onClick={toggleApplicationMenu}
            className="flex items-center justify-center w-10 h-10 text-gray-700 rounded-lg z-[99999] hover:bg-gray-100 dark:text-gray-400 dark:hover:bg-gray-800 lg:hidden"
          >
            <svg width="24" height="24" fill="none" xmlns="http://www.w3.org/2000/svg">
              {/* Icône de menu application */}
              <path d="M12 13a1 1 0 100-2 1 1 0 000 2zm-7 0a1 1 0 100-2 1 1 0 000 2zm14 0a1 1 0 100-2 1 1 0 000 2z" fill="currentColor"/>
            </svg>
          </button>
        </div>

        <div className="flex items-center justify-between w-full px-4 py-2 lg:justify-end lg:py-0">
          {!isCollapsed && (
            <div className="hidden lg:block lg:mr-4 relative w-64">
              <input
                ref={inputRef}
                type="text"
                placeholder="Search (Ctrl+K)"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full px-4 py-2 text-sm border rounded-md dark:bg-gray-800 dark:text-white dark:border-gray-700 focus:outline-none focus:ring-2 focus:ring-[#64FF07] focus:border-transparent"
                aria-label="Search"
              />
              <kbd className="absolute right-2 top-2 px-2 py-1 text-xs text-gray-500 bg-gray-100 rounded dark:bg-gray-700 dark:text-gray-300">
                ⌘K
              </kbd>
            </div>
          )}

          <button
            onClick={() => {
              document.documentElement.classList.toggle("dark");
            }}
            className="inline-flex items-center justify-center transition-colors rounded-full w-[45px] h-[45px] bg-[#64FF07] hover:bg-[#64FF07] overflow-visible"
          >
            {/* Icônes de thème inchangées */}
          </button>

          {user && <UserDropdown user={user} onLogout={onLogout} />}
        </div>
      </div>
    </header>
  );
};

export default AppHeader;