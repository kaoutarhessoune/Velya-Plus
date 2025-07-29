import { useState } from 'react';
import "../../style.css";
import {
  IoLogoApple,
  IoHomeOutline,
  IoPeopleOutline,
  IoChatbubbleOutline,
  IoHelpCircleOutline,
  IoSettingsOutline,
  IoLockClosedOutline,
  IoLogOutOutline,
  IoMenuOutline
} from "react-icons/io5";
import ClientDashboard from "./ClientDashboard";

export default function Dashboard() {
  const [isNavActive, setIsNavActive] = useState(false);
  const [selectedPage, setSelectedPage] = useState("Dashboard");
  const [hoveredIndex, setHoveredIndex] = useState(null);

  const toggleMenu = () => setIsNavActive(!isNavActive);

  const navItems = [
    { icon: <IoLogoApple />, title: 'Brand Name', disabled: true },
    { icon: <IoHomeOutline />, title: 'Dashboard' },
    { icon: <IoPeopleOutline />, title: 'Clients' },
    { icon: <IoChatbubbleOutline />, title: 'Messages' },
    { icon: <IoHelpCircleOutline />, title: 'Help' },
    { icon: <IoSettingsOutline />, title: 'Settings' },
    { icon: <IoLockClosedOutline />, title: 'Password' },
    { icon: <IoLogOutOutline />, title: 'Sign Out' }
  ];

  const renderPage = () => {
    switch (selectedPage) {
      case "Clients":
        return <ClientDashboard />;
      case "Dashboard":
        return <div className="p-6 text-xl font-medium">Bienvenue dans le tableau de bord.</div>;
      default:
        return <div className="p-6">Contenu à venir pour: {selectedPage}</div>;
    }
  };

  return (
    <div className={`container ${isNavActive ? 'active' : ''}`}>
      <div className={`navigation ${isNavActive ? 'active' : ''}`}>
        <ul>
          {navItems.map((item, index) => (
            <li
              key={index}
              className={`${hoveredIndex === index ? 'hovered' : ''} ${item.disabled ? 'pointer-events-none opacity-50' : ''}`}
              onMouseOver={() => setHoveredIndex(index)}
              onClick={() => !item.disabled && setSelectedPage(item.title)}
            >
              <a href="#">
                <span className="icon">{item.icon}</span>
                <span className="title">{item.title}</span>
              </a>
            </li>
          ))}
        </ul>
      </div>

      <div className={`main ${isNavActive ? 'active' : ''}`}>
        <div className="topbar">
          <div className="toggle" onClick={toggleMenu}>
            <IoMenuOutline />
          </div>
        </div>
        <div className="main-content p-4">
          {renderPage()}
        </div>
      </div>
    </div>
  );
}
