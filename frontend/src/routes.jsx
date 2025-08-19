// frontend/src/routes.jsx (excerpt)
import ClientsDashboard from './pages/AdminDashboard/ClientDashboard.jsx'; // Adjust path if your file is .js

// ... inside AppRoutes component
<Route
    path="/admin/clients"
    element={
        <PrivateRoute>
            <ClientsDashboard />
        </PrivateRoute>
    }
/>