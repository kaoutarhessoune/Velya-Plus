import { useEffect, useState } from "react";
import axios from "axios";

export default function UsersTable() {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchUsers = async () => {
      try {
        const token = localStorage.getItem("token");
        const response = await axios.get("http://localhost:5000/public/users", {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        });
        console.log("✅ Utilisateurs chargés :", response.data);
        setUsers(response.data);
      } catch (error) {
        console.error("❌ Erreur lors du chargement des utilisateurs:", error);
      } finally {
        setLoading(false);
      }
    };

    fetchUsers();
  }, []);

  if (loading) {
    return (
      <div className="text-center my-12">
        <div className="inline-block animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-[#64FF07]"></div>
        <p className="mt-4 text-black dark:text-gray-100">Chargement des utilisateurs...</p>
      </div>
    );
  }

  if (users.length === 0) {
    return <p className="p-6 text-center text-gray-600 dark:text-gray-300">Aucun utilisateur trouvé.</p>;
  }

  return (
    <div className="container mx-auto px-4 py-8">
      <div className="bg-white dark:bg-black p-6 border-[#64FF07] border-2 rounded-lg shadow-lg">
        <h2 className="text-3xl font-bold mb-6 text-center text-black dark:text-white">👤 Utilisateurs</h2>

        <div className="overflow-x-auto shadow-md rounded-lg">
          <table className="min-w-full divide-y divide-gray-200 dark:divide-gray-700 text-sm">
            <thead className="bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300 uppercase tracking-wider">
              <tr>
                <th className="px-6 py-3 text-left">Prénom</th>
                <th className="px-6 py-3 text-left">Nom</th>
                <th className="px-6 py-3 text-left">✉️ Email</th>
              </tr>
            </thead>
            <tbody className="bg-white dark:bg-black divide-y divide-gray-200 dark:divide-gray-700 text-gray-800 dark:text-gray-100">
              {users.map((user) => (
                <tr key={user._id} className="hover:bg-gray-50 dark:hover:bg-gray-800">
                  <td className="px-6 py-4">{user.fname || "-"}</td>
                  <td className="px-6 py-4">{user.lname || "-"}</td>
                  <td className="px-6 py-4">{user.email || "-"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
