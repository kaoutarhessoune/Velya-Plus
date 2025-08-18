import { createContext, useContext, useState, useEffect, useCallback } from "react";

const SidebarContext = createContext();

export const useSidebar = () => {
  const context = useContext(SidebarContext);
  if (!context) {
    throw new Error("useSidebar must be used within a SidebarProvider");
  }
  return context;
};

export const SidebarProvider = ({ children }) => {
  const [state, setState] = useState({
    isExpanded: false, // Changé à false par défaut
    isMobileOpen: false,
    isHovered: false,
    isCollapsed: true // Nouvel état pour gérer l'affichage minimaliste
  });

  const checkMobile = useCallback(() => {
    return window.innerWidth < 768;
  }, []);

  const toggleSidebar = useCallback(() => {
    setState(prev => ({
      ...prev,
      isExpanded: !prev.isExpanded,
      isCollapsed: !prev.isCollapsed
    }));
  }, []);

  const toggleMobileSidebar = useCallback(() => {
    setState(prev => ({
      ...prev,
      isMobileOpen: !prev.isMobileOpen,
      isCollapsed: !prev.isMobileOpen // On montre tout quand le menu mobile est ouvert
    }));
  }, []);

  useEffect(() => {
    const handleResize = () => {
      const isMobile = checkMobile();
      setState(prev => ({
        ...prev,
        isExpanded: !isMobile && !prev.isCollapsed,
        isMobileOpen: isMobile && prev.isMobileOpen,
        isCollapsed: isMobile ? true : prev.isCollapsed
      }));
    };

    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, [checkMobile]);

  return (
    <SidebarContext.Provider value={{
      ...state,
      toggleSidebar,
      toggleMobileSidebar,
      setIsHovered: (isHovered) => setState(prev => ({ ...prev, isHovered })),
      toggleCollapsed: () => setState(prev => ({ ...prev, isCollapsed: !prev.isCollapsed }))
    }}>
      {children}
    </SidebarContext.Provider>
  );
};