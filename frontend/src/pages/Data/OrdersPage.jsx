import { useState, useEffect, useCallback, useMemo } from "react";
import { TiRefresh } from "react-icons/ti";
import { format, parseISO } from "date-fns";
import { fr } from "date-fns/locale";
import Button from "../../components/common/Button";
import DataApi from "../../services/dataApi";

const LoadingSpinner = () => (
  <div className="text-center my-12">
    <div className="inline-block animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-[#64FF07]"></div>
    <p className="mt-4 text-black dark:text-gray-100">Chargement des commandes...</p>
  </div>
);

const ErrorMessage = ({ error, onRetry }) => (
  <div className="bg-red-100 dark:bg-red-700 text-red-800 dark:text-red-100 p-4 rounded-lg mb-6">
    <h3 className="font-bold mb-2">Erreur lors du chargement</h3>
    <p className="mb-4">{error}</p>
    <Button
      onClick={onRetry}
      className="bg-red-600 hover:bg-red-700 text-white"
      leftIcon={<TiRefresh />}
      title="Réessayer"
    />
  </div>
);

const OrderStatusBadge = ({ status }) => {
  const statusColors = {
    'New': 'bg-blue-100 text-blue-800 dark:bg-blue-700 dark:text-blue-100',
    'Assigned': 'bg-yellow-100 text-yellow-800 dark:bg-yellow-700 dark:text-yellow-100',
    'Pending': 'bg-indigo-100 text-indigo-800 dark:bg-indigo-700 dark:text-indigo-100',
    'Out of stock': 'bg-red-100 text-red-800 dark:bg-red-700 dark:text-red-100'
  };

  return (
    <span className={`px-3 py-1 rounded-full text-xs font-medium ${statusColors[status] || 'bg-gray-100 text-gray-800 dark:bg-gray-800 dark:text-gray-100'}`}>
      {status}
    </span>
  );
};

const OrdersTable = ({ orders }) => {
  const formatDate = useCallback((dateString) => {
    return dateString ? format(parseISO(dateString), 'PPP', { locale: fr }) : "N/A";
  }, []);

  return (
    <div className="overflow-x-auto shadow-md rounded-lg">
      <table className="min-w-full border border-gray-300 dark:border-gray-700 text-sm">
        <thead className="bg-blue-100 dark:bg-gray-800 text-gray-700 dark:text-gray-200 uppercase tracking-wider">
          <tr>
            <th className="px-6 py-3 text-left">🆔 Commande</th>
            <th className="px-6 py-3 text-left">👤 Lead ID</th>
            <th className="px-6 py-3 text-left">📌 Statut</th>
            <th className="px-6 py-3 text-left">✉️ Message</th>
            <th className="px-6 py-3 text-left">📅 Dernière mise à jour</th>
          </tr>
        </thead>
        <tbody className="bg-white dark:bg-gray-900 text-gray-800 dark:text-gray-100">
          {orders.map((order) => {
            const hasError = order.statusMsg;
            const rowClass = hasError ? 'bg-red-50 dark:bg-red-900/30' : 'bg-green-50 dark:bg-green-900/30';
            const textClass = hasError ? 'text-red-800 dark:text-red-100' : 'text-green-800 dark:text-green-100';

            return (
              <tr key={order._id} className={`${rowClass} border-t hover:bg-gray-50 dark:hover:bg-gray-800`}>
                <td className={`px-6 py-4 font-semibold ${textClass}`}>{order._id.substring(0, 6)}</td>
                <td className={`px-6 py-4 ${textClass}`}>{order.leadID || "-"}</td>
                <td className={`px-6 py-4 ${textClass}`}>
                  <OrderStatusBadge status={order.status} />
                </td>
                <td className={`px-6 py-4 ${textClass}`}>{order.statusMsg ? "✅ Envoyé" : "❌ Non envoyé"}</td>
                <td className={`px-6 py-4 ${textClass}`}>{formatDate(order.updatedAt)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
};

const OrdersPage = () => {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const fetchData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await DataApi.getCommandes();
      setOrders(result);
    } catch (err) {
      console.error("Erreur de chargement :", err);
      setError("Impossible de récupérer les commandes.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  if (loading) return <LoadingSpinner />;
  if (error) return <ErrorMessage error={error} onRetry={fetchData} />;

  return (
    <div className="container mx-auto px-4 py-8">
      <div className="bg-white dark:bg-black p-6 border-[#64FF07] border-2 rounded-lg shadow-lg">
        <h2 className="text-3xl font-bold mb-6 text-center text-black dark:text-white">📦 Commandes</h2>
        <OrdersTable orders={orders} />
      </div>
    </div>
  );
};

export default OrdersPage;
