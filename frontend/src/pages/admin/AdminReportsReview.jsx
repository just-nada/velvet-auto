// pages/admin/AdminReports.jsx (section signalements)
import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import AdminLayout from './AdminLayout';
import api from '../../services/api';

export default function AdminReports() {
  const navigate = useNavigate();
  const [reports, setReports] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('all');

  useEffect(() => {
    const token = localStorage.getItem('token');
    const user = JSON.parse(localStorage.getItem('velvetUser') || '{}');
    if (!token || user.role !== 'admin') {
      navigate('/auth');
      return;
    }
    fetchReports();
  }, [navigate]);

  const fetchReports = async () => {
    setLoading(true);
    try {
      const res = await api.get('/admin/reports');
      setReports(res.data);
    } catch (error) {
      console.error('Erreur chargement signalements:', error);
    } finally {
      setLoading(false);
    }
  };

  const updateStatus = async (id, status) => {
    try {
      await api.put(`/admin/reports/${id}/status`, { status });
      fetchReports();
    } catch (error) {
      console.error('Erreur mise à jour statut:', error);
    }
  };

  const filteredReports = reports.filter(r => filter === 'all' || r.status === filter);

  const getStatusBadge = (status) => {
    const badges = {
      pending: 'bg-yellow-100 text-yellow-700',
      reviewed: 'bg-blue-100 text-blue-700',
      resolved: 'bg-green-100 text-green-700'
    };
    const labels = {
      pending: 'En attente',
      reviewed: 'Consulté',
      resolved: 'Résolu'
    };
    return { className: badges[status] || 'bg-gray-100', label: labels[status] || status };
  };

  if (loading) {
    return (
      <AdminLayout>
        <div className="flex items-center justify-center h-[60vh]">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
        </div>
      </AdminLayout>
    );
  }

  return (
    <AdminLayout>
      <div className="p-6">
        <div className="mb-6">
          <h1 className="text-2xl font-headline italic text-primary">Signalements</h1>
          <p className="text-sm text-stone-500">Gestion des signalements de vendeurs</p>
        </div>

        {/* Filtres */}
        <div className="flex gap-3 mb-4">
          <button
            onClick={() => setFilter('all')}
            className={`px-4 py-2 rounded-lg text-sm font-medium ${filter === 'all' ? 'bg-primary text-white' : 'bg-stone-100 text-stone-600'}`}
          >
            Tous ({reports.length})
          </button>
          <button
            onClick={() => setFilter('pending')}
            className={`px-4 py-2 rounded-lg text-sm font-medium ${filter === 'pending' ? 'bg-primary text-white' : 'bg-stone-100 text-stone-600'}`}
          >
            En attente ({reports.filter(r => r.status === 'pending').length})
          </button>
          <button
            onClick={() => setFilter('reviewed')}
            className={`px-4 py-2 rounded-lg text-sm font-medium ${filter === 'reviewed' ? 'bg-primary text-white' : 'bg-stone-100 text-stone-600'}`}
          >
            Consultés ({reports.filter(r => r.status === 'reviewed').length})
          </button>
          <button
            onClick={() => setFilter('resolved')}
            className={`px-4 py-2 rounded-lg text-sm font-medium ${filter === 'resolved' ? 'bg-primary text-white' : 'bg-stone-100 text-stone-600'}`}
          >
            Résolus ({reports.filter(r => r.status === 'resolved').length})
          </button>
        </div>

        {/* Liste des signalements */}
        <div className="bg-white rounded-xl shadow-sm border overflow-hidden">
          {filteredReports.length === 0 ? (
            <div className="text-center py-12 text-stone-400">Aucun signalement</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-stone-50 border-b">
                  <tr className="text-left text-xs uppercase text-stone-500">
                    <th className="px-6 py-4">Date</th>
                    <th className="px-6 py-4">Signaleur</th>
                    <th className="px-6 py-4">Vendeur</th>
                    <th className="px-6 py-4">Motif</th>
                    <th className="px-6 py-4">Description</th>
                    <th className="px-6 py-4">Statut</th>
                    <th className="px-6 py-4">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {filteredReports.map(report => {
                    const status = getStatusBadge(report.status);
                    return (
                      <tr key={report._id} className="hover:bg-stone-50">
                        <td className="px-6 py-4 text-sm">{new Date(report.createdAt).toLocaleDateString('fr-FR')}</td>
                        <td className="px-6 py-4">
                          <p className="font-medium">{report.reporterId?.name || 'Inconnu'}</p>
                          <p className="text-xs text-stone-400">{report.reporterId?.email}</p>
                        </td>
                        <td className="px-6 py-4">
                          <p className="font-medium">{report.sellerName}</p>
                          <p className="text-xs text-stone-400">{report.sellerId?.email}</p>
                        </td>
                        <td className="px-6 py-4 text-sm">{report.reason}</td>
                        <td className="px-6 py-4 text-sm max-w-xs truncate">{report.description}</td>
                        <td className="px-6 py-4">
                          <span className={`px-2 py-1 rounded-full text-xs ${status.className}`}>{status.label}</span>
                        </td>
                        <td className="px-6 py-4">
                          <div className="flex gap-2">
                            {report.status === 'pending' && (
                              <>
                                <button
                                  onClick={() => updateStatus(report._id, 'reviewed')}
                                  className="p-1.5 bg-blue-100 rounded-lg text-blue-600 hover:bg-blue-200"
                                  title="Marquer comme consulté"
                                >
                                  <span className="material-symbols-outlined text-sm">visibility</span>
                                </button>
                                <button
                                  onClick={() => updateStatus(report._id, 'resolved')}
                                  className="p-1.5 bg-green-100 rounded-lg text-green-600 hover:bg-green-200"
                                  title="Marquer comme résolu"
                                >
                                  <span className="material-symbols-outlined text-sm">check_circle</span>
                                </button>
                              </>
                            )}
                            {report.status === 'reviewed' && (
                              <button
                                onClick={() => updateStatus(report._id, 'resolved')}
                                className="p-1.5 bg-green-100 rounded-lg text-green-600 hover:bg-green-200"
                                title="Marquer comme résolu"
                              >
                                <span className="material-symbols-outlined text-sm">check_circle</span>
                              </button>
                            )}
                          </div>
                        </td>
                       </tr>
                    );
                  })}
                </tbody>
               </table>
            </div>
          )}
        </div>
      </div>
    </AdminLayout>
  );
}