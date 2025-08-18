import { useEffect, useState } from "react";
import axios from "axios";

export default function OrdersTable() {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchOrders = async () => {
      try {
        const response = await axios.get("http://localhost:5000/api/commandes");
        setOrders(response.data);
      } catch (err) {
        console.error("Erreur lors du chargement des commandes:", err);
      } finally {
        setLoading(false);
      }
    };

    fetchOrders();
  }, []);

  if (loading) {
    return <p className="p-5">Chargement des commandes...</p>;
  }

  if (orders.length === 0) {
    return <p className="p-6 text-center text-gray-600">Aucune commande trouvée.</p>;
  }

  return (
    <div className="p-6">
      <h1 className="text-2xl font-bold text-gray-800 mb-6">📦 Liste des Commandes</h1>
      <div className="overflow-x-auto shadow-md rounded-lg">
        <table className="min-w-full border border-gray-300 dark:border-gray-700 text-sm">
          <thead className="bg-blue-100 dark:bg-gray-800 text-gray-700 dark:text-gray-200 uppercase tracking-wider">
            <tr>
              <th className="px-6 py-3 text-left">🆔 Commande</th>
              <th className="px-6 py-3 text-left">👤 Lead ID</th>
              <th className="px-6 py-3 text-left">📌 Statut</th>
              <th className="px-6 py-3 text-left">🕒 Créée le</th>
              <th className="px-6 py-3 text-left">🚚 Expédiée le</th>
              <th className="px-6 py-3 text-left">📬 Livrée le</th>
              <th className="px-6 py-3 text-left">↩️ Retournée le</th>
            </tr>
          </thead>
          <tbody className="bg-white dark:bg-gray-900 text-gray-800 dark:text-gray-100">
            {orders.map((order) => (
              <tr key={order._id} className="border-t hover:bg-gray-50 dark:hover:bg-gray-800">
                <td className="px-6 py-4">{order._id}</td>
                <td className="px-6 py-4">{order.leadID || "-"}</td>
                <td className="px-6 py-4">{order.status || "-"}</td>
                <td className="px-6 py-4">{order.createdAt ? new Date(order.createdAt).toLocaleDateString() : "-"}</td>
                <td className="px-6 py-4">{order.shippedAt ? new Date(order.shippedAt).toLocaleDateString() : "-"}</td>
                <td className="px-6 py-4">{order.deliveredAt ? new Date(order.deliveredAt).toLocaleDateString() : "-"}</td>
                <td className="px-6 py-4">{order.returnedAt ? new Date(order.returnedAt).toLocaleDateString() : "-"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
