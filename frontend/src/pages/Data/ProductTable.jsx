import { useEffect, useState } from "react";
import axios from "axios";

export default function ProductTable() {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchProducts = async () => {
      try {
        const token = localStorage.getItem("token");
        const response = await axios.get("http://localhost:5000/api/products", {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        });

        const fetchedProducts = response.data.products || response.data;
        setProducts(fetchedProducts);
      } catch (error) {
        console.error("❌ Erreur lors du chargement des produits:", error);
      } finally {
        setLoading(false);
      }
    };

    fetchProducts();
  }, []);

  if (loading) {
    return (
      <div className="text-center my-12">
        <div className="inline-block animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-[#64FF07]"></div>
        <p className="mt-4 text-black dark:text-gray-100">Chargement des produits...</p>
      </div>
    );
  }

  return (
    <div className="container mx-auto px-4 py-8">
      <div className="bg-white dark:bg-black p-6 border-[#64FF07] border-2 rounded-lg shadow-lg">
        <h2 className="text-3xl font-bold mb-6 text-center text-black dark:text-white">🛍️ Liste des Produits</h2>
        <div className="overflow-x-auto shadow-md rounded-lg">
          <table className="min-w-full border border-gray-300 dark:border-gray-700 text-sm">
            <thead className="bg-blue-100 dark:bg-gray-800 text-gray-700 dark:text-gray-200 uppercase tracking-wider">
              <tr>
                <th className="px-6 py-3 text-left">SKU</th>
                <th className="px-6 py-3 text-left">Nom</th>
                <th className="px-6 py-3 text-left">Description</th>
                <th className="px-6 py-3 text-left">Prix</th>
                <th className="px-6 py-3 text-left">Catégorie</th>
                <th className="px-6 py-3 text-left">Couleur</th>
                <th className="px-6 py-3 text-left">Taille</th>
                <th className="px-6 py-3 text-left">Marque</th>
              </tr>
            </thead>
            <tbody className="bg-white dark:bg-gray-900 divide-y divide-gray-200 dark:divide-gray-700">
              {products.map((product) => (
                <tr key={product._id} className="hover:bg-gray-50 dark:hover:bg-gray-800">
                  <td className="px-6 py-4 whitespace-nowrap text-gray-800 dark:text-gray-100">{product.SKU}</td>
                  <td className="px-6 py-4 whitespace-nowrap text-gray-800 dark:text-gray-100">{product.name}</td>
                  <td className="px-6 py-4 whitespace-nowrap text-gray-800 dark:text-gray-100">{product.description}</td>
                  <td className="px-6 py-4 whitespace-nowrap text-gray-800 dark:text-gray-100">{product.price} MAD</td>
                  <td className="px-6 py-4 whitespace-nowrap text-gray-800 dark:text-gray-100">{product.category}</td>
                  <td className="px-6 py-4 whitespace-nowrap text-gray-800 dark:text-gray-100">{product.color}</td>
                  <td className="px-6 py-4 whitespace-nowrap text-gray-800 dark:text-gray-100">{product.size}</td>
                  <td className="px-6 py-4 whitespace-nowrap text-gray-800 dark:text-gray-100">{product.brand || "-"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
