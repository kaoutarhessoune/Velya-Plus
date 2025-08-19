// src/components/home/Dashboard.jsx
import React, { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import "../../style.css";
import {
    // ... icons ...
} from "react-icons/io5";

import EcommerceMetrics from "./EcommerceMetrics";
import GeographicStats from "./GeographicStats";
import OfferStats from "./OfferStats";
import ClientList from "../../pages/ClientList"; // The table for customers
import ListOrdersPage from "../../pages/Data/ListOrdersPage"; // Assuming this is your orders table
import Produit from "../../pages/Product/Produit"; // Assuming this is your products table
import MessagesListPage from "../../pages/Message/MessagesListPage"; // Assuming this is your messages table
import OffersListPage from "../../pages/Offer/OffersListPage"; // Assuming this is your offers table

export default function Dashboard() {
    const [isNavActive, setIsNavActive] = useState(false);
    const [hoveredIndex, setHoveredIndex] = useState(null);
    const location = useLocation();

    const [activeContent, setActiveContent] = useState('overview');

    const toggleMenu = () => setIsNavActive(!isNavActive);

    const handleCardClick = (contentKey) => {
        // --- ADD THIS LOG ---
        console.log("Dashboard: Card clicked! Attempting to set activeContent to:", contentKey);
        setActiveContent(contentKey);
    };

    const navItems = [
        // ... your nav items ...
    ];

    const renderMainContent = () => {
        // --- ADD THIS LOG ---
        console.log("Dashboard: renderMainContent called. Current activeContent is:", activeContent);

        switch (activeContent) {
            case 'overview':
                console.log("Dashboard: Returning 'overview' content (EcommerceMetrics, GeographicStats, OfferStats).");
                return (
                    <>
                        <div className="cardBox">
                            <EcommerceMetrics onCardClick={handleCardClick} />
                        </div>
                        <div className="details">
                            <div className="recentOrders">
                                <div className="cardHeader">
                                    <h2>Recent Clients</h2>
                                    <Link to="/dashboard/clients" className="btn">View All (separate page)</Link>
                                </div>
                                <p>Summary of recent activities and data.</p>
                            </div>
                            <div className="col-span-12">
                                <GeographicStats />
                            </div>
                            <div className="col-span-12">
                                <OfferStats />
                            </div>
                        </div>
                    </>
                );
            case 'clients':
                console.log("Dashboard: Returning ClientList component.");
                return <ClientList />;
            case 'orders':
                console.log("Dashboard: Returning ListOrdersPage component.");
                return <ListOrdersPage />;
            case 'products':
                console.log("Dashboard: Returning Produit component.");
                return <Produit />;
            case 'messages':
                console.log("Dashboard: Returning MessagesListPage component.");
                return <MessagesListPage />;
            case 'offers':
                console.log("Dashboard: Returning OffersListPage component.");
                return <OffersListPage />;
            default:
                console.log("Dashboard: Unknown activeContent, returning default div.");
                return <div>Content not found.</div>;
        }
    };

    return (
        <div className={`container ${isNavActive ? 'active' : ''}`}>
            {/* ... rest of your component */}
            <div className={`main ${isNavActive ? 'active' : ''}`}>
                <div className="topbar">
                    {/* ... topbar content */}
                </div>

                {/* This is where the main content changes based on activeContent state */}
                <div className="details">
                    {renderMainContent()}
                </div>
            </div>
        </div>
    );
}