import React, { useEffect, useState } from "react";

// Sous-composant pour lister les clients
const ClientList = ({ clients }) => (
    <ul className="list-disc pl-5">
        {clients.map(client => (
            <li key={client._id} className="mb-2">
                {client.customerName} : ({client.customerPhone}) - {client.customerCity}, {client.customerCountry}
            </li>
        ))}
    </ul>
);

const ClientDashboard = () => {
    const [clients, setClients] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);

    useEffect(() => {
        const fetchDashboardData = async () => {
            try {
                await new Promise(resolve => setTimeout(resolve, 1000)); // Simulation de chargement
                setClients([
                    {
                        _id: '1',
                        customerCity: "Agadir",
                        customerCountry: "Maroc",
                        customerName: "Olaya Elguarch",
                        customerPhone: "0607521786"
                    },
                    {
                        _id: '2',
                        customerCity: "Tantan",
                        customerCountry: "Maroc",
                        customerName: "Kaoutar Ouchen",
                        customerPhone: "065897412"
                    }
                ]);
            } catch (err) {
                setError(err.message || "Failed to load dashboard data.");
            } finally {
                setLoading(false);
            }
        };

        fetchDashboardData();
    }, []);

    if (loading) {
        return <div className="p-4 text-center">Loading client dashboard...</div>;
    }

    if (error) {
        return <div className="p-4 text-center text-red-500">{error}</div>;
    }

    return (
        <div className="container mx-auto p-4">
            <h1 className="text-3xl font-bold mb-6">Client Dashboard</h1>
            <p>Welcome to the client dashboard</p>

            <div className="bg-gray-100 p-6 rounded-lg shadow-md mb-8">
                <h2 className="text-2xl font-semibold mb-4">Client Statistics</h2>
                <p>Charts related to client data will be displayed here.</p>
                {/* <DashboardCharts data={dashboardStats} /> */}
            </div>

            <div className="bg-white p-6 rounded-lg shadow-md">
                <h2 className="text-2xl font-semibold mb-4">All Clients</h2>
                {clients.length > 0 ? (
                    <ClientList clients={clients} />
                ) : (
                    <p>No clients found.</p>
                )}
            </div>
        </div>
    );
};

export default ClientDashboard;