import   { useEffect, useState } from "react";
import axios from "axios";

const ClientList = ({ clients }) => (
  <ul className="list-disc pl-5 space-y-2">
    {clients.map(client => (
      <li key={client._id}>
        <strong>{client.customerName}</strong> ({client.customerPhone}) – {client.customerCity}, {client.customerCountry}
      </li>
    ))}
  </ul>
);

const ClientDashboard = () => {
  const [clients, setClients] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    const fetchClients = async () => {
      try {
        const res = await axios.get("http://localhost:5000/api/clients");
        setClients(res.data.clients);
      } catch (err) {
        setError(err.message || "Erreur de chargement");
      } finally {
        setLoading(false);
      }
    };

    fetchClients();
  }, []);

  return (
    <div className="container mx-auto p-4">
      <h1 className="text-3xl font-bold mb-6">Client Dashboard</h1>

      <div className="bg-gray-100 p-6 rounded-lg shadow-md mb-6">
        <h2 className="text-2xl font-semibold mb-2">Statistiques des Clients</h2>
        <p>Des graphiques/statistiques viendront ici.</p>
      </div>

      <div className="bg-white p-6 rounded-lg shadow-md">
        <h2 className="text-2xl font-semibold mb-4">Liste des Clients</h2>

        {loading ? (
          <p className="text-gray-500">Chargement...</p>
        ) : error ? (
          <p className="text-red-500">{error}</p>
        ) : clients.length > 0 ? (
          <ClientList clients={clients} />
        ) : (
          <p>Aucun client trouvé.</p>
        )}
      </div>
    </div>
  );
};

export default ClientDashboard;
