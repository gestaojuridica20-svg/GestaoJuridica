import React, { useState, useEffect } from 'react';
import { Users, Shield, Trash2, Plus, X, Save, Key, CheckCircle, AlertCircle, Loader2, CreditCard, Settings as SettingsIcon } from 'lucide-react';

interface User {
  id: number;
  email: string;
  subscription_status: 'active' | 'expired' | 'trial' | 'lifetime' | 'blocked';
  plan: 'trial' | 'basic' | 'professional' | 'premium' | 'lifetime';
  is_admin: number;
}

interface PendingPayment {
  id: number;
  user_id: number;
  email: string;
  amount: number;
  plan: string;
  status: 'pending' | 'approved' | 'rejected';
  created_at: string;
}

interface AdminDashboardProps {
  token: string;
  onClose: () => void;
}

export default function AdminDashboard({ token, onClose }: AdminDashboardProps) {
  const [activeTab, setActiveTab] = useState<'users' | 'payments' | 'settings' | 'email'>('users');
  const [users, setUsers] = useState<User[]>([]);
  const [payments, setPayments] = useState<PendingPayment[]>([]);
  const [pixKey, setPixKey] = useState('');
  const [platformPrice, setPlatformPrice] = useState('');
  const [smtpHost, setSmtpHost] = useState('');
  const [smtpPort, setSmtpPort] = useState('');
  const [smtpUser, setSmtpUser] = useState('');
  const [smtpPass, setSmtpPass] = useState('');
  const [emailTemplate, setEmailTemplate] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [savingPix, setSavingPix] = useState(false);
  const [savingEmail, setSavingEmail] = useState(false);
  
  // New User Form
  const [newEmail, setNewEmail] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [newIsAdmin, setNewIsAdmin] = useState(0);
  const [isCreating, setIsCreating] = useState(false);

  // Delete Confirmation
  const [userToDelete, setUserToDelete] = useState<number | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  useEffect(() => {
    if (activeTab === 'users') fetchUsers();
    if (activeTab === 'payments') fetchPayments();
    if (activeTab === 'settings' || activeTab === 'email') fetchSettings();
  }, [activeTab]);

  const fetchSettings = async () => {
    try {
      const res = await fetch('/api/settings', {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setPixKey(data.pix_key || '');
        setPlatformPrice(data.platform_price || '99.90');
        setSmtpHost(data.smtp_host || '');
        setSmtpPort(data.smtp_port || '465');
        setSmtpUser(data.smtp_user || '');
        setSmtpPass(data.smtp_pass || '');
        setEmailTemplate(data.email_template || '');
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleSaveEmailSettings = async () => {
    setSavingEmail(true);
    try {
      const res = await fetch('/api/settings', {
        method: 'PATCH',
        headers: { 
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ 
          smtp_host: smtpHost,
          smtp_port: smtpPort,
          smtp_user: smtpUser,
          smtp_pass: smtpPass,
          email_template: emailTemplate
        })
      });
      if (res.ok) alert('Configurações de E-mail salvas com sucesso!');
    } catch (err) {
      console.error(err);
    } finally {
      setSavingEmail(false);
    }
  };
  const handleSavePixSettings = async () => {
    setSavingPix(true);
    try {
      const res = await fetch('/api/settings', {
        method: 'PATCH',
        headers: { 
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ 
          pix_key: pixKey,
          platform_price: platformPrice
        })
      });
      if (res.ok) alert('Configurações PIX salvas com sucesso!');
    } catch (err) {
      console.error(err);
    } finally {
      setSavingPix(false);
    }
  };

  const fetchPayments = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/payments', {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setPayments(data);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleApprovePayment = async (id: number) => {
    try {
      const res = await fetch(`/api/admin/payments/${id}/approve`, {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) fetchPayments();
    } catch (err) {
      console.error(err);
    }
  };

  const handleRejectPayment = async (id: number) => {
    try {
      const res = await fetch(`/api/admin/payments/${id}/reject`, {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) fetchPayments();
    } catch (err) {
      console.error(err);
    }
  };

  const fetchUsers = async () => {
    try {
      const res = await fetch('/api/admin/users', {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (!res.ok) throw new Error('Falha ao buscar usuários');
      let data;
      try {
        data = await res.json();
      } catch (e) {
        throw new Error('Resposta inválida do servidor');
      }
      setUsers(data);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsCreating(true);
    try {
      const res = await fetch('/api/admin/users', {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          email: newEmail,
          password: newPassword,
          is_admin: newIsAdmin,
          subscription_status: 'trial'
        })
      });
      if (!res.ok) throw new Error('Falha ao criar usuário');
      fetchUsers();
      setIsAddModalOpen(false);
      setNewEmail('');
      setNewPassword('');
      setNewIsAdmin(0);
    } catch (err: any) {
      alert(err.message);
    } finally {
      setIsCreating(false);
    }
  };

  const handleUpdatePlan = async (userId: number, plan: string) => {
    try {
      const res = await fetch(`/api/admin/users/${userId}`, {
        method: 'PATCH',
        headers: { 
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ plan })
      });
      if (res.ok) fetchUsers();
    } catch (err) {
      console.error(err);
    }
  };
  const handleUpdateStatus = async (userId: number, status: string) => {
    try {
      const res = await fetch(`/api/admin/users/${userId}`, {
        method: 'PATCH',
        headers: { 
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ subscription_status: status })
      });
      if (res.ok) fetchUsers();
    } catch (err) {
      console.error(err);
    }
  };

  const handleToggleAdmin = async (userId: number, currentIsAdmin: number) => {
    try {
      const res = await fetch(`/api/admin/users/${userId}`, {
        method: 'PATCH',
        headers: { 
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ is_admin: currentIsAdmin === 1 ? 0 : 1 })
      });
      if (res.ok) fetchUsers();
    } catch (err) {
      console.error(err);
    }
  };

  const handleDeleteUser = async () => {
    if (!userToDelete) return;
    setIsDeleting(true);
    try {
      const res = await fetch(`/api/admin/users/${userToDelete}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) {
        fetchUsers();
        setUserToDelete(null);
      } else {
        const data = await res.json();
        alert(data.error);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[100] bg-[#F8F9FA] overflow-auto">
      <header className="bg-white border-b border-gray-200 sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="bg-indigo-600 p-2 rounded-lg">
              <Shield className="w-5 h-5 text-white" />
            </div>
            <h1 className="text-xl font-bold text-gray-900">Painel Administrativo</h1>
          </div>
          <button 
            onClick={onClose}
            className="p-2 text-gray-400 hover:text-gray-600 transition-colors"
          >
            <X className="w-6 h-6" />
          </button>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="flex items-center gap-4 mb-8 border-b border-gray-200">
          <button
            onClick={() => setActiveTab('users')}
            className={`pb-4 px-2 font-bold text-sm transition-all relative ${
              activeTab === 'users' ? 'text-indigo-600' : 'text-gray-400 hover:text-gray-600'
            }`}
          >
            Usuários
            {activeTab === 'users' && <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-indigo-600" />}
          </button>
          <button
            onClick={() => setActiveTab('payments')}
            className={`pb-4 px-2 font-bold text-sm transition-all relative ${
              activeTab === 'payments' ? 'text-indigo-600' : 'text-gray-400 hover:text-gray-600'
            }`}
          >
            Pagamentos Pendentes
            {activeTab === 'payments' && <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-indigo-600" />}
          </button>
          <button
            onClick={() => setActiveTab('settings')}
            className={`pb-4 px-2 font-bold text-sm transition-all relative ${
              activeTab === 'settings' ? 'text-indigo-600' : 'text-gray-400 hover:text-gray-600'
            }`}
          >
            Configurações PIX
            {activeTab === 'settings' && <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-indigo-600" />}
          </button>
          <button
            onClick={() => setActiveTab('email')}
            className={`pb-4 px-2 font-bold text-sm transition-all relative ${
              activeTab === 'email' ? 'text-indigo-600' : 'text-gray-400 hover:text-gray-600'
            }`}
          >
            Configurações de E-mail
            {activeTab === 'email' && <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-indigo-600" />}
          </button>
        </div>

        {activeTab === 'users' && (
          <>
            <div className="flex items-center justify-between mb-8">
              <div>
                <h2 className="text-2xl font-bold text-gray-900">Gestão de Usuários</h2>
                <p className="text-gray-500">Gerencie acessos e status de assinaturas dos seus clientes.</p>
              </div>
              <button
                onClick={() => setIsAddModalOpen(true)}
                className="bg-indigo-600 text-white px-6 py-3 rounded-xl font-bold hover:bg-indigo-700 transition-all shadow-lg shadow-indigo-100 flex items-center gap-2"
              >
                <Plus className="w-5 h-5" />
                Novo Usuário
              </button>
            </div>

            {loading ? (
              <div className="flex flex-col items-center justify-center py-20">
                <Loader2 className="w-10 h-10 text-indigo-600 animate-spin mb-4" />
                <p className="text-gray-500 font-medium">Carregando usuários...</p>
              </div>
            ) : error ? (
              <div className="bg-red-50 border border-red-100 p-6 rounded-2xl text-center">
                <AlertCircle className="w-12 h-12 text-red-500 mx-auto mb-4" />
                <h3 className="text-lg font-bold text-red-900 mb-2">Erro ao carregar dados</h3>
                <p className="text-red-600 mb-6">{error}</p>
                <button onClick={fetchUsers} className="text-indigo-600 font-bold hover:underline">Tentar novamente</button>
              </div>
            ) : (
              <div className="bg-white border border-gray-200 rounded-2xl overflow-hidden shadow-sm">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-gray-50 border-b border-gray-200">
                      <th className="px-6 py-4 text-xs font-bold text-gray-500 uppercase tracking-wider">Usuário</th>
                      <th className="px-6 py-4 text-xs font-bold text-gray-500 uppercase tracking-wider">Status Assinatura</th>
                      <th className="px-6 py-4 text-xs font-bold text-gray-500 uppercase tracking-wider">Tipo</th>
                      <th className="px-6 py-4 text-xs font-bold text-gray-500 uppercase tracking-wider text-right">Ações</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {users.map((u) => (
                      <tr key={u.id} className="hover:bg-gray-50 transition-colors">
                        <td className="px-6 py-4">
                          <div className="flex items-center gap-3">
                            <div className="w-10 h-10 bg-indigo-50 rounded-full flex items-center justify-center">
                              <Users className="w-5 h-5 text-indigo-600" />
                            </div>
                            <span className="font-medium text-gray-900">{u.email}</span>
                          </div>
                        </td>
                        <td className="px-6 py-4">
                          <div className="flex flex-col gap-1">
                            <select
                              value={u.subscription_status}
                              onChange={(e) => handleUpdateStatus(u.id, e.target.value)}
                              className={`text-xs font-bold px-3 py-1 rounded-full border-none focus:ring-2 focus:ring-indigo-500 outline-none ${
                                u.subscription_status === 'active' 
                                  ? 'bg-emerald-50 text-emerald-700' 
                                  : u.subscription_status === 'lifetime'
                                  ? 'bg-indigo-50 text-indigo-700'
                                  : u.subscription_status === 'blocked'
                                  ? 'bg-gray-900 text-white'
                                  : 'bg-red-50 text-red-700'
                              }`}
                            >
                              <option value="active">Ativa (30 dias)</option>
                              <option value="expired">Expirado (Pagar)</option>
                              <option value="trial">Teste (3 dias)</option>
                              <option value="lifetime">Vitalício (Sempre Ativo)</option>
                              <option value="blocked">Bloqueado (Sem Acesso)</option>
                            </select>
                            
                            <select
                              value={u.plan || 'trial'}
                              onChange={(e) => handleUpdatePlan(u.id, e.target.value)}
                              className="text-[10px] font-bold px-2 py-0.5 rounded bg-gray-100 text-gray-600 border-none outline-none"
                            >
                              <option value="trial">Plano: Teste</option>
                              <option value="basic">Plano: Básico (5)</option>
                              <option value="professional">Plano: Profissional (15)</option>
                              <option value="premium">Plano: Premium (Ilimitado)</option>
                              <option value="lifetime">Plano: Vitalício</option>
                            </select>
                          </div>
                        </td>
                        <td className="px-6 py-4">
                          <button
                            onClick={() => handleToggleAdmin(u.id, u.is_admin)}
                            className={`flex items-center gap-2 text-sm font-medium ${
                              u.is_admin === 1 ? 'text-indigo-600' : 'text-gray-500'
                            }`}
                          >
                            <Shield className={`w-4 h-4 ${u.is_admin === 1 ? 'fill-indigo-600' : ''}`} />
                            {u.is_admin === 1 ? 'Administrador' : 'Usuário Comum'}
                          </button>
                        </td>
                        <td className="px-6 py-4 text-right">
                          <button
                            onClick={() => setUserToDelete(u.id)}
                            className="p-2 text-gray-400 hover:text-red-600 transition-colors"
                            title="Excluir Usuário"
                          >
                            <Trash2 className="w-5 h-5" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}

        {activeTab === 'payments' && (
          <>
            <div className="mb-8">
              <h2 className="text-2xl font-bold text-gray-900">Pagamentos Pendentes</h2>
              <p className="text-gray-500">Aprove ou rejeite as notificações de pagamento dos seus clientes.</p>
            </div>

            {loading ? (
              <div className="flex justify-center py-20">
                <Loader2 className="w-10 h-10 text-indigo-600 animate-spin" />
              </div>
            ) : (
              <div className="bg-white border border-gray-200 rounded-2xl overflow-hidden shadow-sm">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-gray-50 border-b border-gray-200">
                      <th className="px-6 py-4 text-xs font-bold text-gray-500 uppercase tracking-wider">Usuário</th>
                      <th className="px-6 py-4 text-xs font-bold text-gray-500 uppercase tracking-wider">Valor</th>
                      <th className="px-6 py-4 text-xs font-bold text-gray-500 uppercase tracking-wider">Data</th>
                      <th className="px-6 py-4 text-xs font-bold text-gray-500 uppercase tracking-wider">Status</th>
                      <th className="px-6 py-4 text-xs font-bold text-gray-500 uppercase tracking-wider text-right">Ações</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {payments.map((p) => (
                      <tr key={p.id} className="hover:bg-gray-50 transition-colors">
                        <td className="px-6 py-4">
                          <div className="flex flex-col">
                            <span className="font-medium text-gray-900">{p.email}</span>
                            <span className="text-[10px] font-bold text-indigo-600 uppercase">{p.plan || 'premium'}</span>
                          </div>
                        </td>
                        <td className="px-6 py-4 text-gray-600">R$ {p.amount.toFixed(2)}</td>
                        <td className="px-6 py-4 text-gray-500 text-sm">
                          {new Date(p.created_at).toLocaleDateString('pt-BR')}
                        </td>
                        <td className="px-6 py-4">
                          <span className={`text-xs font-bold px-2 py-1 rounded-full ${
                            p.status === 'pending' ? 'bg-amber-50 text-amber-700' :
                            p.status === 'approved' ? 'bg-emerald-50 text-emerald-700' :
                            'bg-red-50 text-red-700'
                          }`}>
                            {p.status === 'pending' ? 'Pendente' :
                             p.status === 'approved' ? 'Aprovado' : 'Rejeitado'}
                          </span>
                        </td>
                        <td className="px-6 py-4 text-right">
                          {p.status === 'pending' && (
                            <div className="flex items-center justify-end gap-2">
                              <button
                                onClick={() => handleApprovePayment(p.id)}
                                className="p-2 text-emerald-600 hover:bg-emerald-50 rounded-lg transition-colors"
                                title="Aprovar"
                              >
                                <CheckCircle className="w-5 h-5" />
                              </button>
                              <button
                                onClick={() => handleRejectPayment(p.id)}
                                className="p-2 text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                                title="Rejeitar"
                              >
                                <X className="w-5 h-5" />
                              </button>
                            </div>
                          )}
                        </td>
                      </tr>
                    ))}
                    {payments.length === 0 && (
                      <tr>
                        <td colSpan={5} className="px-6 py-12 text-center text-gray-400">
                          Nenhum pagamento pendente encontrado.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}

        {activeTab === 'settings' && (
          <div className="max-w-2xl">
            <div className="mb-8">
              <h2 className="text-2xl font-bold text-gray-900">Configurações PIX</h2>
              <p className="text-gray-500">Defina a chave PIX e o valor da mensalidade que os clientes verão.</p>
            </div>

            <div className="bg-white border border-gray-200 rounded-2xl p-8 shadow-sm">
              <div className="space-y-6">
                <div>
                  <label className="block text-sm font-bold text-gray-700 mb-2">Sua Chave PIX (Nubank)</label>
                  <input
                    type="text"
                    value={pixKey}
                    onChange={(e) => setPixKey(e.target.value)}
                    className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-indigo-500 outline-none transition-all"
                    placeholder="CPF, E-mail, Telefone ou Chave Aleatória"
                  />
                  <p className="text-xs text-gray-400 mt-2">
                    Esta chave será exibida para todos os usuários que estiverem com a assinatura expirada.
                  </p>
                </div>

                <div>
                  <label className="block text-sm font-bold text-gray-700 mb-2">Valor da Mensalidade (R$)</label>
                  <input
                    type="text"
                    value={platformPrice}
                    onChange={(e) => setPlatformPrice(e.target.value)}
                    className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-indigo-500 outline-none transition-all"
                    placeholder="Ex: 99.90"
                  />
                  <p className="text-xs text-gray-400 mt-2">
                    Valor cobrado mensalmente dos advogados cadastrados.
                  </p>
                </div>

                <button
                  onClick={handleSavePixSettings}
                  disabled={savingPix}
                  className="w-full py-4 bg-indigo-600 text-white rounded-xl font-bold hover:bg-indigo-700 transition-all shadow-lg shadow-indigo-100 flex items-center justify-center gap-2 disabled:opacity-50"
                >
                  {savingPix ? <Loader2 className="w-5 h-5 animate-spin" /> : <Save className="w-5 h-5" />}
                  Salvar Configurações
                </button>
              </div>
            </div>
          </div>
        )}
        {activeTab === 'email' && (
          <div className="max-w-3xl">
            <div className="mb-8">
              <h2 className="text-2xl font-bold text-gray-900">Configurações de Notificação</h2>
              <p className="text-gray-500">Configure o e-mail que enviará os lembretes automáticos de prazos.</p>
            </div>

            <div className="bg-white border border-gray-200 rounded-2xl p-8 shadow-sm">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
                <div>
                  <label className="block text-sm font-bold text-gray-700 mb-2">Servidor SMTP</label>
                  <input
                    type="text"
                    value={smtpHost}
                    onChange={(e) => setSmtpHost(e.target.value)}
                    className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-indigo-500 outline-none transition-all"
                    placeholder="Ex: smtp.gmail.com"
                  />
                </div>
                <div>
                  <label className="block text-sm font-bold text-gray-700 mb-2">Porta SMTP</label>
                  <input
                    type="text"
                    value={smtpPort}
                    onChange={(e) => setSmtpPort(e.target.value)}
                    className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-indigo-500 outline-none transition-all"
                    placeholder="Ex: 465 ou 587"
                  />
                </div>
                <div>
                  <label className="block text-sm font-bold text-gray-700 mb-2">E-mail do Remetente</label>
                  <input
                    type="email"
                    value={smtpUser}
                    onChange={(e) => setSmtpUser(e.target.value)}
                    className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-indigo-500 outline-none transition-all"
                    placeholder="seu-email@gmail.com"
                  />
                </div>
                <div>
                  <label className="block text-sm font-bold text-gray-700 mb-2">Senha do E-mail (ou Senha de App)</label>
                  <input
                    type="password"
                    value={smtpPass}
                    onChange={(e) => setSmtpPass(e.target.value)}
                    className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-indigo-500 outline-none transition-all"
                    placeholder="••••••••"
                  />
                </div>
              </div>

              <div className="mb-8">
                <label className="block text-sm font-bold text-gray-700 mb-2">Mensagem Padrão de Notificação</label>
                <textarea
                  value={emailTemplate}
                  onChange={(e) => setEmailTemplate(e.target.value)}
                  className="w-full h-40 px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-indigo-500 outline-none transition-all resize-none"
                  placeholder="Olá, este é um lembrete de que há um compromisso agendado para o seu cliente {cliente} em {data}..."
                />
                <p className="text-xs text-gray-400 mt-2">
                  Use as tags <strong>{'{cliente}'}</strong>, <strong>{'{tipo}'}</strong> e <strong>{'{data}'}</strong> para personalizar a mensagem automaticamente.
                </p>
              </div>

              <button
                onClick={handleSaveEmailSettings}
                disabled={savingEmail}
                className="w-full py-4 bg-indigo-600 text-white rounded-xl font-bold hover:bg-indigo-700 transition-all shadow-lg shadow-indigo-100 flex items-center justify-center gap-2 disabled:opacity-50"
              >
                {savingEmail ? <Loader2 className="w-5 h-5 animate-spin" /> : <Save className="w-5 h-5" />}
                Salvar Configurações de E-mail
              </button>
            </div>
          </div>
        )}
      </main>

      {/* Add User Modal */}
      {isAddModalOpen && (
        <div className="fixed inset-0 z-[110] flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
          <div
            className="bg-white rounded-3xl shadow-2xl w-full max-w-md overflow-hidden"
          >
            <div className="px-8 py-6 border-b border-gray-100 flex items-center justify-between">
              <h3 className="text-xl font-bold text-gray-900">Cadastrar Novo Usuário</h3>
              <button onClick={() => setIsAddModalOpen(false)} className="text-gray-400 hover:text-gray-600">
                <X className="w-6 h-6" />
              </button>
            </div>
            <form onSubmit={handleCreateUser} className="p-8 space-y-6">
              <div>
                <label className="block text-sm font-bold text-gray-700 mb-2">E-mail de Acesso</label>
                <input
                  type="email"
                  required
                  value={newEmail}
                  onChange={(e) => setNewEmail(e.target.value)}
                  className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-indigo-500 outline-none transition-all"
                  placeholder="exemplo@email.com"
                />
              </div>
              <div>
                <label className="block text-sm font-bold text-gray-700 mb-2">Senha Inicial</label>
                <div className="relative">
                  <Key className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 w-5 h-5" />
                  <input
                    type="password"
                    required
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    className="w-full pl-12 pr-4 py-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-indigo-500 outline-none transition-all"
                    placeholder="••••••••"
                  />
                </div>
              </div>
              <div className="flex items-center gap-3 p-4 bg-indigo-50 rounded-xl">
                <input
                  type="checkbox"
                  id="isAdmin"
                  checked={newIsAdmin === 1}
                  onChange={(e) => setNewIsAdmin(e.target.checked ? 1 : 0)}
                  className="w-5 h-5 text-indigo-600 rounded focus:ring-indigo-500"
                />
                <label htmlFor="isAdmin" className="text-sm font-bold text-indigo-900 cursor-pointer">
                  Definir como Administrador
                </label>
              </div>
              <div className="pt-4 flex gap-3">
                <button
                  type="button"
                  onClick={() => setIsAddModalOpen(false)}
                  className="flex-1 py-4 text-gray-600 font-bold hover:bg-gray-50 rounded-xl transition-all"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={isCreating}
                  className="flex-1 py-4 bg-indigo-600 text-white rounded-xl font-bold hover:bg-indigo-700 transition-all shadow-lg shadow-indigo-100 disabled:opacity-50 flex items-center justify-center gap-2"
                >
                  {isCreating ? <Loader2 className="w-5 h-5 animate-spin" /> : <Save className="w-5 h-5" />}
                  Criar Usuário
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {userToDelete !== null && (
        <div className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
          <div
            className="bg-white rounded-3xl shadow-2xl w-full max-w-sm overflow-hidden"
          >
            <div className="p-8 text-center">
              <div className="w-16 h-16 bg-red-50 rounded-full flex items-center justify-center mx-auto mb-6">
                <Trash2 className="w-8 h-8 text-red-500" />
              </div>
              <h3 className="text-xl font-bold text-gray-900 mb-2">Excluir Usuário?</h3>
              <p className="text-gray-500 mb-8">
                Esta ação é irreversível. Todos os dados deste usuário (clientes, documentos e notas) serão apagados permanentemente.
              </p>
              <div className="flex gap-3">
                <button
                  onClick={() => setUserToDelete(null)}
                  className="flex-1 py-3 text-gray-600 font-bold hover:bg-gray-50 rounded-xl transition-all"
                >
                  Cancelar
                </button>
                <button
                  onClick={handleDeleteUser}
                  disabled={isDeleting}
                  className="flex-1 py-3 bg-red-600 text-white rounded-xl font-bold hover:bg-red-700 transition-all shadow-lg shadow-red-100 disabled:opacity-50 flex items-center justify-center gap-2"
                >
                  {isDeleting ? <Loader2 className="w-5 h-5 animate-spin" /> : 'Excluir'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
