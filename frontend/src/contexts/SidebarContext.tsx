import React, { createContext, useContext, useState } from 'react';

interface SidebarContextValue {
  isOpen: boolean;
  setIsOpen: (open: boolean) => void;
  activeModule: string;
  setActiveModule: (module: string) => void;
}

const SidebarContext = createContext<SidebarContextValue>({
  isOpen: true,
  setIsOpen: () => {},
  activeModule: 'structure',
  setActiveModule: () => {},
});

export const SidebarProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [isOpen, setIsOpen] = useState(true);
  const [activeModule, setActiveModule] = useState('structure');

  return (
    <SidebarContext.Provider value={{ isOpen, setIsOpen, activeModule, setActiveModule }}>
      {children}
    </SidebarContext.Provider>
  );
};

export default SidebarContext;
