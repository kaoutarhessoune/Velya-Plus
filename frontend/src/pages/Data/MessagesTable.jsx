import { useEffect, useState } from "react";
import axios from "axios";

export default function MessagesTable() {
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchMessages = async () => {
      try {
        const token = localStorage.getItem("token");
        const response = await axios.get("http://localhost:5000/api/messages", {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        });
        console.log("✅ Messages chargés :", response.data);
        setMessages(response.data);
      } catch (error) {
        console.error("❌ Erreur lors du chargement des messages:", error);
      } finally {
        setLoading(false);
      }
    };

    fetchMessages();
  }, []);

  if (loading) {
    return (
      <div className="text-center my-12">
        <div className="inline-block animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-[#64FF07]"></div>
        <p className="mt-4 text-black dark:text-gray-100">Chargement des messages...</p>
      </div>
    );
  }

  if (messages.length === 0) {
    return (
      <p className="p-6 text-center text-gray-600 dark:text-gray-300">
        Aucun message trouvé.
      </p>
    );
  }

  return (
    <div className="container mx-auto px-4 py-8">
      <div className="bg-white dark:bg-black p-6 border-[#64FF07] border-2 rounded-lg shadow-lg">
        <h2 className="text-3xl font-bold mb-6 text-center text-black dark:text-white">
          💬 Messages
        </h2>

        <div className="overflow-x-auto shadow-md rounded-lg">
          <table className="min-w-full divide-y divide-gray-200 dark:divide-gray-700 text-sm">
            <thead className="bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300 uppercase tracking-wider">
              <tr>
                <th className="px-6 py-3 text-left">🆔 ID</th>
                <th className="px-6 py-3 text-left">📩 Contenu</th>
                <th className="px-6 py-3 text-left">📤 Statut</th>
                <th className="px-6 py-3 text-left">🔥 Priorité</th>
                <th className="px-6 py-3 text-left">🧮 Score</th>
                <th className="px-6 py-3 text-left">🕒 Date</th>
              </tr>
            </thead>
            <tbody className="bg-white dark:bg-black divide-y divide-gray-200 dark:divide-gray-700 text-gray-800 dark:text-gray-100">
              {messages.map((msg) => (
                <tr
                  key={msg._id}
                  className="hover:bg-gray-50 dark:hover:bg-gray-800"
                >
                  <td className="px-6 py-4">{msg._id.slice(0, 6)}</td>
                  <td className="px-6 py-4">{msg.content || "-"}</td>
                  <td className="px-6 py-4">
                    {msg.statusSend ? (
                      <span className="text-green-600 font-semibold">
                        Envoyé
                      </span>
                    ) : (
                      <span className="text-red-600 font-semibold">
                        Non envoyé
                      </span>
                    )}
                  </td>
                  <td className="px-6 py-4 capitalize">{msg.priorityLevel || "-"}</td>
                  <td className="px-6 py-4">{msg.priorityScore ?? "-"}</td>
                  <td className="px-6 py-4">
                    {msg.metadata?.createdAt
                      ? new Date(msg.metadata.createdAt).toLocaleString()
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
