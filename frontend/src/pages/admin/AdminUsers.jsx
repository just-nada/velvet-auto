import { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import AdminLayout from './AdminLayout';
import api from '../../services/api';

export default function AdminUsers() {
  const navigate = useNavigate();
  const location = useLocation();
  const [users, setUsers] = useState([]);
  const [currentAdminId, setCurrentAdminId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [roleFilter, setRoleFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [periodFilter, setPeriodFilter] = useState('all');
  const [reportedFilter, setReportedFilter] = useState(false);

  // Lire le paramètre d'URL ?filter=reported
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    setReportedFilter(params.get('filter') === 'reported');
  }, [location.search]);

  useEffect(() => {
    const token = localStorage.getItem('token');
    const user = JSON.parse(localStorage.getItem('velvetUser') || '{}');
    if (!token || user.role !== 'admin') {
      navigate('/auth');
      return;
    }
    setCurrentAdminId(user.id);
    fetchUsers();
  }, [navigate]);

  const fetchUsers = async () => {
    setLoading(true);
    try {
      const response = await api.get('/admin/users');
      setUsers(response.data);
    } catch (error) {
      console.error('Erreur chargement utilisateurs:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleSuspend = async (userId) => {
    if (userId === currentAdminId) {
      alert('Vous ne pouvez pas suspendre votre propre compte administrateur');
      return;
    }
    if (window.confirm('Suspendre ce compte utilisateur ?')) {
      try {
        await api.put(`/admin/users/${userId}/suspend`);
        fetchUsers();
      } catch (error) {
        console.error('Erreur suspension:', error);
      }
    }
  };

  const handleActivate = async (userId) => {
    if (window.confirm('Réactiver ce compte utilisateur ?')) {
      try {
        await api.put(`/admin/users/${userId}/activate`);
        fetchUsers();
      } catch (error) {
        console.error('Erreur activation:', error);
      }
    }
  };

  const handleDelete = async (userId) => {
    if (userId === currentAdminId) {
      alert('Vous ne pouvez pas supprimer votre propre compte administrateur');
      return;
    }
    if (window.confirm('⚠️ Supprimer définitivement ce compte ? Toutes les données associées seront perdues. Cette action est irréversible.')) {
      try {
        await api.delete(`/admin/users/${userId}`);
        fetchUsers();
      } catch (error) {
        console.error('Erreur suppression:', error);
        alert('Erreur lors de la suppression');
      }
    }
  };

  const getDateFilter = (date) => {
    const createdAt = new Date(date);
    const now = new Date();
    const diffDays = Math.floor((now - createdAt) / (1000 * 60 * 60 * 24));
    switch(periodFilter) {
      case 'week': return diffDays <= 7;
      case 'month': return diffDays <= 30;
      case 'year': return diffDays <= 365;
      default: return true;
    }
  };

  const getRoleLabel = (role) => {
    switch(role) {
      case 'admin': return 'Administrateur';
      case 'seller': return 'Vendeur';
      default: return 'Client';
    }
  };

  const getRoleColor = (role) => {
    switch(role) {
      case 'admin': return 'bg-primary/10 text-primary';
      case 'seller': return 'bg-emerald-100 text-emerald-700';
      default: return 'bg-stone-100 text-stone-700';
    }
  };

  const filteredUsers = users.filter(user => {
    const matchesSearch = user.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         user.email?.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesRole = roleFilter === 'all' || user.role === roleFilter;
    const matchesStatus = statusFilter === 'all' || 
      (statusFilter === 'active' && user.isActive !== false) ||
      (statusFilter === 'suspended' && user.isActive === false);
    const matchesPeriod = getDateFilter(user.createdAt);
    const matchesReported = !reportedFilter || (user.reportCount && user.reportCount > 0);
    return matchesSearch && matchesRole && matchesStatus && matchesPeriod && matchesReported;
  });

  const activeCount = users.filter(u => u.isActive !== false).length;
  const suspendedCount = users.filter(u => u.isActive === false).length;
  const reportedCount = users.filter(u => u.reportCount > 0).length;

  if (loading) {
    return (
      <AdminLayout>
        <div className="flex items-center justify-center h-screen">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
          <p className="text-stone-500 ml-3">Chargement des utilisateurs...</p>
        </div>
      </AdminLayout>
    );
  }

  return (
    <AdminLayout>
      <div className="p-6 md:p-8">
        <header className="mb-6">
          <h1 className="text-2xl md:text-3xl font-headline italic text-primary">Gestion des utilisateurs</h1>
          <p className="text-sm text-stone-500">Gérez les comptes clients et vendeurs</p>
        </header>

        <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 mb-6">
          <div className="bg-white rounded-xl p-4 shadow-sm border border-stone-100">
            <p className="text-stone-400 text-xs uppercase tracking-wider">Total utilisateurs</p>
            <p className="font-headline text-2xl text-primary">{users.length}</p>
          </div>
          <div className="bg-white rounded-xl p-4 shadow-sm border border-stone-100">
            <p className="text-stone-400 text-xs uppercase tracking-wider">Comptes actifs</p>
            <p className="font-headline text-2xl text-green-600">{activeCount}</p>
          </div>
          <div className="bg-white rounded-xl p-4 shadow-sm border border-stone-100">
            <p className="text-stone-400 text-xs uppercase tracking-wider">Comptes suspendus</p>
            <p className="font-headline text-2xl text-orange-500">{suspendedCount}</p>
          </div>
          <div className="bg-white rounded-xl p-4 shadow-sm border border-stone-100">
            <p className="text-stone-400 text-xs uppercase tracking-wider">Comptes signalés</p>
            <p className="font-headline text-2xl text-red-500">{reportedCount}</p>
          </div>
        </div>

        <div className="flex flex-wrap gap-4 mb-6">
          <div className="relative flex-1 min-w-[200px]">
            <input
              type="text"
              placeholder="Rechercher par nom ou email..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-2 border border-stone-200 rounded-lg focus:ring-2 focus:ring-primary/40 outline-none"
            />
            <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-stone-400 text-lg">search</span>
          </div>
          <select value={roleFilter} onChange={(e) => setRoleFilter(e.target.value)} className="px-4 py-2 border rounded-lg">
            <option value="all">Tous les rôles</option>
            <option value="user">Clients</option>
            <option value="seller">Vendeurs</option>
            <option value="admin">Administrateurs</option>
          </select>
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="px-4 py-2 border rounded-lg">
            <option value="all">Tous les statuts</option>
            <option value="active">Actifs</option>
            <option value="suspended">Suspendus</option>
          </select>
          <select value={periodFilter} onChange={(e) => setPeriodFilter(e.target.value)} className="px-4 py-2 border rounded-lg">
            <option value="all">Toutes les périodes</option>
            <option value="week">Dernière semaine</option>
            <option value="month">Dernier mois</option>
            <option value="year">Dernière année</option>
          </select>
          <button
            onClick={() => setReportedFilter(!reportedFilter)}
            className={`px-4 py-2 rounded-lg border transition ${
              reportedFilter ? 'bg-red-500 text-white border-red-500' : 'bg-white text-stone-600 border-stone-200'
            }`}
          >
            {reportedFilter ? '✓ Signalés uniquement' : 'Filtrer signalés'}
          </button>
        </div>

        <div className="bg-white rounded-xl shadow-sm border border-stone-100 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-stone-50 border-b">
                <tr className="text-left text-xs uppercase tracking-wider text-stone-500">
                  <th className="px-6 py-4">Utilisateur</th>
                  <th className="px-6 py-4">Email</th>
                  <th className="px-6 py-4">Rôle</th>
                  <th className="px-6 py-4">Signalements</th>
                  <th className="px-6 py-4">Inscrit le</th>
                  <th className="px-6 py-4">Statut</th>
                  <th className="px-6 py-4">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {filteredUsers.length === 0 ? (
                  <tr><td colSpan="7" className="px-6 py-12 text-center text-stone-500">Aucun utilisateur trouvé</td></tr>
                ) : (
                  filteredUsers.map(user => {
                    const isCurrentAdmin = user._id === currentAdminId;
                    const reportCount = user.reportCount || 0;
                    return (
                      <tr key={user._id} className="hover:bg-stone-50 transition">
                        <td className="px-6 py-4">
                          <div className="flex items-center gap-3">
                            <div className={`w-8 h-8 rounded-full flex items-center justify-center ${isCurrentAdmin ? 'bg-primary/30' : 'bg-primary/20'}`}>
                              <span className="material-symbols-outlined text-primary text-sm">person</span>
                            </div>
                            <div>
                              <span className="font-medium">{user.name}</span>
                              {isCurrentAdmin && <span className="ml-2 text-[10px] bg-primary/20 text-primary px-2 py-0.5 rounded-full">Vous</span>}
                            </div>
                          </div>
                        </td>
                        <td className="px-6 py-4 text-sm">{user.email}</td>
                        <td className="px-6 py-4">
                          <span className={`text-sm px-3 py-1 rounded-full ${getRoleColor(user.role)}`}>
                            {getRoleLabel(user.role)}
                          </span>
                          {user.role === 'seller' && user.sellerInfo?.storeName && (
                            <p className="text-[10px] text-stone-400 mt-1">Boutique: {user.sellerInfo.storeName}</p>
                          )}
                        </td>
                        <td className="px-6 py-4">
                          {reportCount > 0 ? (
                            <span className="bg-red-100 text-red-700 text-xs font-bold px-2 py-1 rounded-full">
                              {reportCount} signalement{reportCount > 1 ? 's' : ''}
                            </span>
                          ) : (
                            <span className="text-stone-400 text-xs">—</span>
                          )}
                        </td>
                        <td className="px-6 py-4 text-sm">{new Date(user.createdAt).toLocaleDateString()}</td>
                        <td className="px-6 py-4">
                          <div className="flex items-center gap-2">
                            <span className={`w-2 h-2 rounded-full ${user.isActive !== false ? 'bg-green-500' : 'bg-red-500'}`}></span>
                            <span className={`text-sm ${user.isActive !== false ? 'text-green-700' : 'text-red-700'}`}>
                              {user.isActive !== false ? 'Actif' : 'Suspendu'}
                            </span>
                          </div>
                        </td>
                        <td className="px-6 py-4">
                          <div className="flex gap-2">
                            {!isCurrentAdmin && (
                              <>
                                {user.isActive !== false ? (
                                  <button onClick={() => handleSuspend(user._id)} className="p-1.5 bg-orange-100 rounded-lg text-orange-600 hover:bg-orange-200 transition" title="Suspendre">
                                    <span className="material-symbols-outlined text-sm">block</span>
                                  </button>
                                ) : (
                                  <button onClick={() => handleActivate(user._id)} className="p-1.5 bg-green-100 rounded-lg text-green-600 hover:bg-green-200 transition" title="Activer">
                                    <span className="material-symbols-outlined text-sm">check_circle</span>
                                  </button>
                                )}
                                <button onClick={() => handleDelete(user._id)} className="p-1.5 bg-red-100 rounded-lg text-red-600 hover:bg-red-200 transition" title="Supprimer">
                                  <span className="material-symbols-outlined text-sm">delete</span>
                                </button>
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </AdminLayout>
  );
}