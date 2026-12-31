import { lazy, Suspense } from "react";

const CareerAnalytics = lazy(() => import("./CareerAnalytics"));

function AdminDashboard({ admin }) {
  return (
    <Suspense fallback={<div className="admin-analytics-loading" role="status">Loading analytics workspace...</div>}>
      <CareerAnalytics admin={admin} />
    </Suspense>
  );
}

export default AdminDashboard;
