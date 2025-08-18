import { useEffect, useState } from "react";
import axios from "axios";

export default function OffersTable() {
  const [offers, setOffers] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchOffers = async () => {
      try {
        const token = localStorage.getItem("token");
        const response = await axios.get("http://localhost:5000/api/offers", {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        });
        console.log("✅ Offres chargées :", response.data);
        setOffers(response.data);
      } catch (error) {
        console.error("❌ Erreur lors du chargement des offres:", error);
      } finally {
        setLoading(false);
      }
    };

    fetchOffers();
  }, []);

  if (loading) {
    return (
      <div className="text-center my-12">
        <div className="inline-block animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-[#64FF07]"></div>
        <p className="mt-4 text-black dark:text-gray-100">Chargement des offres...</p>
      </div>
    );
  }

  if (offers.length === 0) {
    return (
      <p className="p-6 text-center text-gray-600 dark:text-gray-300">
        Aucune offre trouvée.
      </p>
    );
  }

  return (
    <div className="container mx-auto px-4 py-8">
      <div className="bg-white dark:bg-black p-6 border-[#64FF07] border-2 rounded-lg shadow-lg">
        <h2 className="text-3xl font-bold mb-6 text-center text-black dark:text-white">
          🎁 Offres
        </h2>

        <div className="overflow-x-auto shadow-md rounded-lg">
          <table className="min-w-full divide-y divide-gray-200 dark:divide-gray-700 text-sm">
            <thead className="bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300 uppercase tracking-wider">
              <tr>
                <th className="px-6 py-3 text-left">📝 Texte</th>
                <th className="px-6 py-3 text-left">🔗 Store URL</th>
                <th className="px-6 py-3 text-left">📤 Statut</th>
                <th className="px-6 py-3 text-left">🕒 Créée le</th>
              </tr>
            </thead>
            <tbody className="bg-white dark:bg-black divide-y divide-gray-200 dark:divide-gray-700 text-gray-800 dark:text-gray-100">
              {offers.map((offer) => (
                <tr
                  key={offer._id}
                  className="hover:bg-gray-50 dark:hover:bg-gray-800"
                >
                  <td className="px-6 py-4">{offer.text || "-"}</td>
                  <td className="px-6 py-4">
                    <a
                      href={offer.storeUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-blue-600 dark:text-blue-300 underline"
                    >
                      {offer.storeUrl || "-"}
                    </a>
                  </td>
                  <td className="px-6 py-4">
                    {offer.statusSend ? (
                      <span className="text-green-600 font-semibold">
                        Envoyée
                      </span>
                    ) : (
                      <span className="text-red-600 font-semibold">
                        Non envoyée
                      </span>
                    )}
                  </td>
                  <td className="px-6 py-4">
                    {offer.createdAt
                      ? new Date(offer.createdAt).toLocaleString()
                      : "-"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
