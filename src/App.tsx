import React, { useState, useEffect } from 'react';
import { Plus, Trash2, FileText, Calendar, User, Search, X, ChevronRight, Scale, Pencil, Download, Paperclip, Eye, Save, Loader2, Settings, Image as ImageIcon, Shield, RotateCw, ExternalLink, CreditCard } from 'lucide-react';
import PDFViewer from './components/PDFViewer';
import Login from './components/Login';
import AdminDashboard from './components/AdminDashboard';
import SubscriptionModal from './components/SubscriptionModal';

interface Client {
  id: number;
  name: string;
  medical_exam_date: string;
  deadline: string;
  status: 'Em andamento' | 'Finalizado';
  modality: 'Presencial' | 'Online';
  notes?: string;
}

interface Document {
  id: number;
  client_id: number;
  name: string;
  file_data?: string;
  file_type?: string;
}

export default function App() {
  console.log('App: Rendering component...');
  const [clients, setClients] = useState<Client[]>([]);
  const [token, setToken] = useState<string | null>(() => {
    try {
      return localStorage.getItem('token');
    } catch (e) {
      return null;
    }
  });
  const [user, setUser] = useState<any>(() => {
    try {
      const stored = localStorage.getItem('user');
      return stored ? JSON.parse(stored) : null;
    } catch (e) {
      return null;
    }
  });
  const [selectedClient, setSelectedClient] = useState<Client | null>(null);
  const [documents, setDocuments] = useState<Document[]>([]);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [editingClient, setEditingClient] = useState<Client | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedClientDocInput, setSelectedClientDocInput] = useState('');

  // Form states
  const [newName, setNewName] = useState('');
  const [newMedicalExamDate, setNewMedicalExamDate] = useState('');
  const [newDeadline, setNewDeadline] = useState('');
  const [newStatus, setNewStatus] = useState<'Em andamento' | 'Finalizado'>('Em andamento');
  const [newModality, setNewModality] = useState<'Presencial' | 'Online'>('Presencial');
  const [newDocs, setNewDocs] = useState<{name: string, file_data?: string, file_type?: string}[]>([]);
  const [currentDocInput, setCurrentDocInput] = useState('');
  const [currentDocFile, setCurrentDocFile] = useState<{data: string, type: string} | null>(null);

  // Edit form states
  const [editName, setEditName] = useState('');
  const [editMedicalExamDate, setEditMedicalExamDate] = useState('');
  const [editDeadline, setEditDeadline] = useState('');
  const [editModality, setEditModality] = useState<'Presencial' | 'Online'>('Presencial');
  const [editStatus, setEditStatus] = useState<'Em andamento' | 'Finalizado'>('Em andamento');

  const [selectedClientDocFile, setSelectedClientDocFile] = useState<{data: string, type: string} | null>(null);

  // Notes and Preview states
  const [clientNotes, setClientNotes] = useState('');
  const [isSavingNotes, setIsSavingNotes] = useState(false);
  const [previewDoc, setPreviewDoc] = useState<Document | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [imageRotation, setImageRotation] = useState(0);

  const [firmSettings, setFirmSettings] = useState<{firm_name: string, firm_logo: string | null, pix_key: string, platform_price: string, custom_exam_label: string}>({
    firm_name: 'Gestão Jurídica',
    firm_logo: null,
    pix_key: '',
    platform_price: '99.90',
    custom_exam_label: 'Perícia'
  });
  const [isSettingsModalOpen, setIsSettingsModalOpen] = useState(false);
  const [editFirmName, setEditFirmName] = useState('');
  const [editFirmLogo, setEditFirmLogo] = useState<string | null>(null);

  const [isAdminDashboardOpen, setIsAdminDashboardOpen] = useState(false);
  const [isSubscriptionModalOpen, setIsSubscriptionModalOpen] = useState(false);
  const [isInIframe, setIsInIframe] = useState(false);

  const [isSubscriptionExpired, setIsSubscriptionExpired] = useState(false);
  const [isBlocked, setIsBlocked] = useState(false);
  const [renderError, setRenderError] = useState<string | null>(null);
  const [isEditingLabel, setIsEditingLabel] = useState(false);
  const [tempLabel, setTempLabel] = useState('');

  useEffect(() => {
    console.log('App: Initializing...');
    setIsInIframe(window.self !== window.top);
    if (token) {
      try {
        fetchClients();
        fetchSettings();
        checkSubscription();
      } catch (e) {
        console.error('App: Error during initialization:', e);
        setRenderError(String(e));
      }
    }
  }, [token]);

  const checkSubscription = () => {
    if (user?.subscription_status === 'blocked') {
      setIsBlocked(true);
      return;
    }
    setIsBlocked(false);
    
    if (user?.subscription_status === 'lifetime') {
      setIsSubscriptionExpired(false);
      return;
    }
    if (user && user.subscription_expiry) {
      const now = new Date();
      const expiry = new Date(user.subscription_expiry);
      if (now > expiry) {
        setIsSubscriptionExpired(true);
      } else {
        setIsSubscriptionExpired(false);
      }
    } else if (user && user.subscription_status !== 'active' && user.subscription_status !== 'trial') {
      setIsSubscriptionExpired(true);
    }
  };

  const getSubscriptionLabel = () => {
    if (!user) return '';
    if (user.subscription_status === 'lifetime') return 'Assinatura Vitalícia';
    
    const planName = user.plan === 'trial' ? 'Teste' : 
                    user.plan === 'basic' ? 'Básico' : 
                    user.plan === 'professional' ? 'Profissional' : 
                    user.plan === 'premium' ? 'Premium' : 'Vitalício';

    const label = `Plano ${planName}`;
    
    if (user.subscription_expiry) {
      const now = new Date();
      const expiry = new Date(user.subscription_expiry);
      const diffTime = expiry.getTime() - now.getTime();
      const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
      
      if (diffDays > 0) {
        return `${label} (${diffDays} ${diffDays === 1 ? 'dia restante' : 'dias restantes'})`;
      }
      return `${label} (Expira hoje)`;
    }
    
    return label;
  };

  const fetchSettings = async () => {
    try {
      const res = await fetch('/api/settings', {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setFirmSettings({
          firm_name: data.firm_name || 'Gestão Jurídica',
          firm_logo: data.firm_logo || null,
          pix_key: data.pix_key || '',
          platform_price: data.platform_price || '99.90',
          custom_exam_label: data.custom_exam_label || 'Perícia'
        });
        setEditFirmName(data.firm_name || 'Gestão Jurídica');
        setEditFirmLogo(data.firm_logo || null);
      } else {
        const text = await res.text();
        console.error(`Settings fetch failed (${res.status}):`, text);
      }
    } catch (error) {
      console.error('Error fetching settings:', error);
    }
  };

  const handleLogin = (newToken: string, newUser: any) => {
    if (newToken) localStorage.setItem('token', newToken);
    localStorage.setItem('user', JSON.stringify(newUser));
    setToken(newToken);
    setUser(newUser);
    
    // Check if expired right after login
    if (newUser.subscription_status === 'blocked') {
      setIsBlocked(true);
      return;
    }
    setIsBlocked(false);

    const now = new Date();
    const expiry = newUser.subscription_expiry ? new Date(newUser.subscription_expiry) : null;
    const isExpired = newUser.subscription_status !== 'lifetime' && 
                     ( (newUser.subscription_status !== 'active' && newUser.subscription_status !== 'trial') || (expiry && now > expiry) );
    if (isExpired) {
      setIsSubscriptionExpired(true);
    }
  };

  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    setToken(null);
    setUser(null);
  };

  useEffect(() => {
    if (previewDoc && previewDoc.file_data) {
      setImageRotation(0);
      // Convert base64 to Blob URL for better browser compatibility (especially for PDFs)
      try {
        const base64Data = previewDoc.file_data.split(',')[1];
        const byteCharacters = atob(base64Data);
        const byteNumbers = new Array(byteCharacters.length);
        for (let i = 0; i < byteCharacters.length; i++) {
          byteNumbers[i] = byteCharacters.charCodeAt(i);
        }
        const byteArray = new Uint8Array(byteNumbers);
        const blob = new Blob([byteArray], { type: previewDoc.file_type });
        const url = URL.createObjectURL(blob);
        setPreviewUrl(url);
      } catch (e) {
        console.error('Error creating preview URL:', e);
        setPreviewUrl(previewDoc.file_data); // Fallback to data URL
      }
    } else {
      if (previewUrl && previewUrl.startsWith('blob:')) {
        URL.revokeObjectURL(previewUrl);
      }
      setPreviewUrl(null);
    }

    return () => {
      if (previewUrl && previewUrl.startsWith('blob:')) {
        URL.revokeObjectURL(previewUrl);
      }
    };
  }, [previewDoc]);

  useEffect(() => {
    if (selectedClient) {
      setClientNotes(selectedClient.notes || '');
    } else {
      setClientNotes('');
    }
  }, [selectedClient]);

  const handleSaveNotes = async () => {
    if (!selectedClient) return;
    setIsSavingNotes(true);
    try {
      const res = await fetch(`/api/clients/${selectedClient.id}`, {
        method: 'PATCH',
        headers: { 
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ notes: clientNotes }),
      });
      if (res.ok) {
        // Update local state
        setClients(clients.map(c => c.id === selectedClient.id ? { ...c, notes: clientNotes } : c));
        setSelectedClient({ ...selectedClient, notes: clientNotes });
      }
    } catch (error) {
      console.error('Error saving notes:', error);
    } finally {
      setIsSavingNotes(false);
    }
  };

  const handleFileRead = (file: File): Promise<{data: string, type: string}> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const base64 = reader.result as string;
        resolve({ data: base64, type: file.type });
      };
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  };

  const fetchClients = async () => {
    try {
      const res = await fetch('/api/clients', {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      
      if (res.status === 401 || res.status === 403 || res.status === 402) {
        let data = {};
        try {
          data = await res.json();
        } catch (e) {}
        
        if ((data as any).subscription_expired || res.status === 402) {
          setIsSubscriptionExpired(true);
          return;
        }
        handleLogout();
        return;
      }
      
      if (!res.ok) {
        throw new Error(`Erro do servidor: ${res.status}`);
      }

      const data = await res.json();
      
      // Fetch document counts for each client
      const clientsWithCounts = await Promise.all(data.map(async (client: Client) => {
        const docRes = await fetch(`/api/clients/${client.id}/documents`, {
          headers: { 'Authorization': `Bearer ${token}` }
        });
        let docs = [];
        if (docRes.ok) {
          try {
            docs = await docRes.json();
          } catch (e) {}
        }
        return { ...client, docCount: docs.length };
      }));
      
      setClients(clientsWithCounts);
    } catch (error) {
      console.error('Error fetching clients:', error);
    }
  };

  const fetchDocuments = async (clientId: number) => {
    try {
      const res = await fetch(`/api/clients/${clientId}/documents`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setDocuments(data);
      }
    } catch (error) {
      console.error('Error fetching documents:', error);
    }
  };

  const handleCreateClient = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName) return;

    try {
      let finalDocs = [...newDocs];
      if (currentDocInput.trim()) {
        finalDocs.push({
          name: currentDocInput.trim(),
          file_data: currentDocFile?.data,
          file_type: currentDocFile?.type
        });
      }

      console.log('Creating client:', { name: newName, medical_exam_date: newMedicalExamDate, deadline: newDeadline, status: newStatus, modality: newModality, docsCount: finalDocs.length });
      const res = await fetch('/api/clients', {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          name: newName,
          medical_exam_date: newMedicalExamDate,
          deadline: newDeadline,
          documents: finalDocs,
          status: newStatus,
          modality: newModality
        }),
      });

      if (res.ok) {
        const createdClient = await res.json();
        setNewName('');
        setNewMedicalExamDate('');
        setNewDeadline('');
        setNewStatus('Em andamento');
        setNewModality('Presencial');
        setNewDocs([]);
        setCurrentDocInput('');
        setCurrentDocFile(null);
        setIsModalOpen(false);
        fetchClients();
        
        // Auto-select the new client
        setSelectedClient(createdClient);
        fetchDocuments(createdClient.id);
      } else {
        const errorData = await res.json();
        console.error('Failed to create client:', errorData);
        if (errorData.limit_reached) {
          alert(`Limite atingido! Seu plano atual (${errorData.current_plan}) permite cadastrar até ${errorData.limit} clientes. Faça um upgrade para continuar.`);
          setIsSubscriptionExpired(true); // Open subscription modal
        } else {
          alert(`Erro ao salvar cliente: ${errorData.error || 'Erro desconhecido'}`);
        }
      }
    } catch (error) {
      console.error('Error creating client:', error);
      alert('Erro de conexão ao tentar salvar o cliente.');
    }
  };

  const handleUpdateClient = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingClient || !editName) return;

    try {
      const res = await fetch(`/api/clients/${editingClient.id}`, {
        method: 'PATCH',
        headers: { 
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          name: editName,
          medical_exam_date: editMedicalExamDate,
          deadline: editDeadline,
          modality: editModality,
          status: editStatus
        }),
      });

      if (res.ok) {
        setIsEditModalOpen(false);
        setEditingClient(null);
        fetchClients();
        if (selectedClient?.id === editingClient.id) {
          setSelectedClient({ 
            ...selectedClient, 
            name: editName, 
            medical_exam_date: editMedicalExamDate,
            deadline: editDeadline, 
            modality: editModality,
            status: editStatus
          });
        }
      }
    } catch (error) {
      console.error('Error updating client:', error);
    }
  };

  const handleUpdateStatus = async (id: number, newStatus: string, e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      const res = await fetch(`/api/clients/${id}`, {
        method: 'PATCH',
        headers: { 
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ status: newStatus }),
      });
      if (res.ok) {
        fetchClients();
        if (selectedClient?.id === id) {
          setSelectedClient({ ...selectedClient, status: newStatus as any });
        }
      }
    } catch (error) {
      console.error('Error updating status:', error);
    }
  };

  const [clientToDelete, setClientToDelete] = useState<number | null>(null);

  const handleDeleteClient = async (id: number) => {
    console.log('handleDeleteClient executing for ID:', id);
    try {
      const res = await fetch(`/api/clients/${id}`, { 
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) {
        fetchClients();
        if (selectedClient?.id === id) setSelectedClient(null);
        setClientToDelete(null);
      } else {
        const errorData = await res.json();
        alert(`Erro ao excluir: ${errorData.error || 'Erro desconhecido'}`);
      }
    } catch (error) {
      console.error('Error deleting client:', error);
      alert('Erro de conexão ao tentar excluir o cliente.');
    }
  };

  const formatDate = (dateStr: string) => {
    if (!dateStr) return 'Não definido';
    // Split YYYY-MM-DD and create local date to avoid timezone shift
    const [year, month, day] = dateStr.split('-').map(Number);
    return new Date(year, month - 1, day).toLocaleDateString('pt-BR');
  };

  const isDeadlineApproaching = (deadline: string) => {
    if (!deadline) return false;
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const [year, month, day] = deadline.split('-').map(Number);
    const deadlineDate = new Date(year, month - 1, day);
    deadlineDate.setHours(0, 0, 0, 0);
    
    const diffTime = deadlineDate.getTime() - today.getTime();
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    
    return diffDays >= 0 && diffDays <= 7;
  };

  const isDeadlineOverdue = (deadline: string) => {
    if (!deadline) return false;
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const [year, month, day] = deadline.split('-').map(Number);
    const deadlineDate = new Date(year, month - 1, day);
    deadlineDate.setHours(0, 0, 0, 0);
    
    return deadlineDate < today;
  };

  const addDocToForm = () => {
    if (currentDocInput.trim()) {
      setNewDocs([...newDocs, { 
        name: currentDocInput.trim(), 
        file_data: currentDocFile?.data, 
        file_type: currentDocFile?.type 
      }]);
      setCurrentDocInput('');
      setCurrentDocFile(null);
    }
  };

  const removeDocFromForm = (index: number) => {
    setNewDocs(newDocs.filter((_, i) => i !== index));
  };

  const filteredClients = clients.filter(c => 
    c.name.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const handleAddDocumentToClient = async () => {
    if (!selectedClient || !selectedClientDocInput.trim()) return;

    try {
      const res = await fetch(`/api/clients/${selectedClient.id}/documents`, {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ 
          name: selectedClientDocInput.trim(),
          file_data: selectedClientDocFile?.data,
          file_type: selectedClientDocFile?.type
        }),
      });

      if (res.ok) {
        setSelectedClientDocInput('');
        setSelectedClientDocFile(null);
        fetchDocuments(selectedClient.id);
      }
    } catch (error) {
      console.error('Error adding document:', error);
    }
  };

  const handleDeleteDocument = async (docId: number) => {
    if (!selectedClient) return;
    try {
      const res = await fetch(`/api/documents/${docId}`, { 
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) {
        fetchDocuments(selectedClient.id);
      }
    } catch (error) {
      console.error('Error deleting document:', error);
    }
  };

  const handleUpdateSettings = async () => {
    try {
      const res = await fetch('/api/settings', {
        method: 'PATCH',
        headers: { 
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ 
          firm_name: editFirmName,
          firm_logo: editFirmLogo,
          custom_exam_label: firmSettings.custom_exam_label
        }),
      });
      if (res.ok) {
        setFirmSettings(prev => ({ 
          ...prev,
          firm_name: editFirmName, 
          firm_logo: editFirmLogo
        }));
        setIsSettingsModalOpen(false);
      }
    } catch (error) {
      console.error('Error updating settings:', error);
    }
  };

  const handleUpdateSettingsQuick = async (newLabel: string) => {
    try {
      const res = await fetch('/api/settings', {
        method: 'PATCH',
        headers: { 
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ 
          custom_exam_label: newLabel
        }),
      });
      if (res.ok) {
        setFirmSettings(prev => ({ 
          ...prev,
          custom_exam_label: newLabel
        }));
      }
    } catch (error) {
      console.error('Error updating settings quick:', error);
    }
  };

  if (renderError) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-red-50 p-4">
        <div className="bg-white p-8 rounded-2xl shadow-xl border border-red-200 text-center">
          <h1 className="text-xl font-bold text-red-600 mb-4">Erro Crítico</h1>
          <p className="text-gray-600 mb-6">{renderError}</p>
          <button onClick={() => window.location.reload()} className="px-6 py-2 bg-gray-900 text-white rounded-lg">Recarregar</button>
        </div>
      </div>
    );
  }

  if (!token) {
    return <Login onLogin={handleLogin} />;
  }

  if (isBlocked) {
    return (
      <div className="min-h-screen bg-[#F8F9FA] flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-white rounded-3xl shadow-xl p-8 text-center border border-red-100">
          <div className="w-20 h-20 bg-red-50 rounded-full flex items-center justify-center mx-auto mb-6">
            <Shield className="w-10 h-10 text-red-500" />
          </div>
          <h1 className="text-2xl font-bold text-gray-900 mb-2">Conta Bloqueada</h1>
          <p className="text-gray-600 mb-8">
            Sua conta foi bloqueada pelo administrador do sistema. 
            Por favor, entre em contato com o suporte para regularizar sua situação.
          </p>
          <button
            onClick={handleLogout}
            className="w-full py-4 bg-gray-900 text-white rounded-xl font-bold hover:bg-gray-800 transition-all"
          >
            Sair da Conta
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F8F9FA] text-[#1A1A1A] font-sans">
      {/* Header */}
      <header className="bg-white border-b border-[#E5E7EB] sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="bg-[#1A1A1A] rounded-lg overflow-hidden flex items-center justify-center w-10 h-10">
              {firmSettings.firm_logo ? (
                <img src={firmSettings.firm_logo} alt="Logo" className="w-full h-full object-cover" referrerPolicy="no-referrer" />
              ) : (
                <Scale className="w-5 h-5 text-white" />
              )}
            </div>
            <h1 className="text-xl font-semibold tracking-tight">{firmSettings.firm_name}</h1>
          </div>
          <div className="flex items-center gap-4">
            <div className="hidden md:block text-right">
              <p className="text-xs font-bold text-gray-900">{user?.email}</p>
              <p className="text-[10px] text-indigo-600 font-bold uppercase tracking-wider">
                {getSubscriptionLabel()}
              </p>
            </div>
            {user?.is_admin === 1 && (
              <button
                onClick={() => setIsAdminDashboardOpen(true)}
                className="p-2 bg-indigo-50 border border-indigo-100 rounded-lg text-indigo-600 hover:bg-indigo-100 transition-colors"
                title="Painel Administrativo"
              >
                <Shield className="w-5 h-5" />
              </button>
            )}
            {user?.is_admin !== 1 && (
              <button
                onClick={() => setIsSubscriptionModalOpen(true)}
                className="p-2 bg-amber-50 border border-amber-100 rounded-lg text-amber-600 hover:bg-amber-100 transition-colors"
                title="Minha Assinatura"
              >
                <CreditCard className="w-5 h-5" />
              </button>
            )}
            {isInIframe && (
              <button
                onClick={() => window.open(window.location.href, '_blank')}
                className="p-2 bg-emerald-50 border border-emerald-100 rounded-lg text-emerald-600 hover:bg-emerald-100 transition-colors"
                title="Abrir em Nova Aba (App)"
              >
                <ExternalLink className="w-5 h-5" />
              </button>
            )}
            <button
              onClick={() => setIsSettingsModalOpen(true)}
              className="p-2 bg-white border border-gray-200 rounded-lg text-gray-400 hover:text-indigo-600 transition-colors"
              title="Configurações do Escritório"
            >
              <Settings className="w-5 h-5" />
            </button>
            <button
              onClick={handleLogout}
              className="p-2 bg-white border border-gray-200 rounded-lg text-gray-400 hover:text-red-500 transition-colors"
              title="Sair"
            >
              <X className="w-5 h-5" />
            </button>
            <button
              onClick={() => setIsModalOpen(true)}
              className="bg-[#1A1A1A] text-white px-4 py-2 rounded-lg flex items-center gap-2 hover:bg-[#333333] transition-colors text-sm font-medium"
            >
              <Plus className="w-4 h-4" />
              Novo Cliente
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          
          {/* Client List Section */}
          <div className="lg:col-span-2 space-y-6">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold">Lista de Clientes</h2>
              <div className="relative">
                <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                <input
                  type="text"
                  placeholder="Buscar cliente..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="pl-10 pr-4 py-2 bg-white border border-[#E5E7EB] rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#1A1A1A]/10 w-64"
                />
              </div>
            </div>

            <div className="bg-white border border-[#E5E7EB] rounded-xl overflow-hidden shadow-sm">
              <div className="grid grid-cols-12 bg-[#F9FAFB] border-b border-[#E5E7EB] px-6 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">
                <div className="col-span-3">Cliente</div>
                <div className="col-span-2 group flex items-center gap-1">
                  {isEditingLabel ? (
                    <input
                      autoFocus
                      type="text"
                      value={tempLabel}
                      onChange={(e) => setTempLabel(e.target.value)}
                      onBlur={() => {
                        if (tempLabel.trim() && tempLabel !== firmSettings.custom_exam_label) {
                          handleUpdateSettingsQuick(tempLabel);
                        }
                        setIsEditingLabel(false);
                      }}
                      onKeyPress={(e) => {
                        if (e.key === 'Enter') {
                          if (tempLabel.trim() && tempLabel !== firmSettings.custom_exam_label) {
                            handleUpdateSettingsQuick(tempLabel);
                          }
                          setIsEditingLabel(false);
                        }
                      }}
                      className="w-full bg-white border border-gray-200 rounded px-1 py-0.5 text-xs focus:outline-none focus:ring-1 focus:ring-indigo-500"
                    />
                  ) : (
                    <>
                      <span>{firmSettings.custom_exam_label}</span>
                      <button 
                        onClick={() => {
                          setTempLabel(firmSettings.custom_exam_label);
                          setIsEditingLabel(true);
                        }}
                        className="opacity-0 group-hover:opacity-100 p-1 hover:bg-gray-200 rounded transition-all"
                      >
                        <Pencil className="w-3 h-3 text-gray-400" />
                      </button>
                    </>
                  )}
                </div>
                <div className="col-span-2">Audiência / Prazo</div>
                <div className="col-span-2">Modalidade</div>
                <div className="col-span-1">Status</div>
                <div className="col-span-2 text-right">Ações</div>
              </div>
              
              <div className="divide-y divide-[#E5E7EB]">
                {filteredClients.length > 0 ? (
                  filteredClients.map((client) => (
                    <div
                      key={client.id}
                      onClick={() => {
                        setSelectedClient(client);
                        fetchDocuments(client.id);
                      }}
                      className={`grid grid-cols-12 px-6 py-4 items-center cursor-pointer transition-colors ${
                        selectedClient?.id === client.id ? 'bg-[#F3F4F6]' : 'hover:bg-[#F9FAFB]'
                      } ${client.status === 'Finalizado' ? 'opacity-60' : ''}`}
                    >
                      <div className="col-span-3 flex items-center gap-3">
                        <div className={`w-8 h-8 rounded-full flex items-center justify-center font-medium text-xs ${
                          client.status === 'Finalizado' ? 'bg-gray-200 text-gray-500' : 'bg-[#1A1A1A]/5 text-[#1A1A1A]'
                        }`}>
                          {client.name.charAt(0).toUpperCase()}
                        </div>
                        <div className="flex flex-col">
                          <span className={`font-medium text-sm ${client.status === 'Finalizado' ? 'line-through text-gray-400' : ''}`}>
                            {client.name}
                          </span>
                          {(client as any).docCount > 0 && (
                            <span className="text-[10px] text-gray-400 flex items-center gap-1">
                              <Paperclip className="w-2.5 h-2.5" />
                              {(client as any).docCount} {(client as any).docCount === 1 ? 'documento' : 'documentos'}
                            </span>
                          )}
                        </div>
                      </div>
                      <div className="col-span-2 flex items-center gap-2 text-sm">
                        <Search className={`w-4 h-4 ${
                          client.status === 'Finalizado' ? 'text-gray-300' : 
                          isDeadlineOverdue(client.medical_exam_date) ? 'text-red-500' : 
                          isDeadlineApproaching(client.medical_exam_date) ? 'text-amber-500' : 'text-gray-400'
                        }`} />
                        <span className={`
                          ${client.status === 'Finalizado' ? 'text-gray-400' : 
                            isDeadlineOverdue(client.medical_exam_date) ? 'text-red-600 font-bold' : 
                            isDeadlineApproaching(client.medical_exam_date) ? 'text-amber-600 font-semibold' : 'text-gray-600'}
                        `}>
                          {formatDate(client.medical_exam_date)}
                        </span>
                      </div>
                      <div className="col-span-2 flex items-center gap-2 text-sm">
                        <Calendar className={`w-4 h-4 ${
                          client.status === 'Finalizado' ? 'text-gray-300' : 
                          isDeadlineOverdue(client.deadline) ? 'text-red-500' : 
                          isDeadlineApproaching(client.deadline) ? 'text-amber-500' : 'text-gray-400'
                        }`} />
                        <span className={`
                          ${client.status === 'Finalizado' ? 'text-gray-400' : 
                            isDeadlineOverdue(client.deadline) ? 'text-red-600 font-bold' : 
                            isDeadlineApproaching(client.deadline) ? 'text-amber-600 font-semibold' : 'text-gray-600'}
                        `}>
                          {formatDate(client.deadline)}
                        </span>
                      </div>
                      <div className="col-span-2">
                        <span className={`px-2 py-1 rounded text-[10px] font-bold uppercase tracking-wider ${
                          client.modality === 'Online' ? 'bg-purple-100 text-purple-700' : 'bg-orange-100 text-orange-700'
                        }`}>
                          {client.modality}
                        </span>
                      </div>
                      <div className="col-span-1">
                        <span className={`px-2 py-1 rounded text-[10px] font-bold uppercase tracking-wider ${
                          client.status === 'Finalizado' 
                            ? 'bg-green-100 text-green-700' 
                            : 'bg-blue-100 text-blue-700'
                        }`}>
                          {client.status}
                        </span>
                      </div>
                      <div className="col-span-2 text-right flex items-center justify-end gap-1">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            setEditingClient(client);
                            setEditName(client.name);
                            setEditMedicalExamDate(client.medical_exam_date || '');
                            setEditDeadline(client.deadline || '');
                            setEditModality(client.modality || 'Presencial');
                            setEditStatus(client.status || 'Em andamento');
                            setIsEditModalOpen(true);
                          }}
                          title="Editar Cliente"
                          className="p-2 text-gray-400 hover:text-[#1A1A1A] hover:bg-gray-100 rounded-full transition-all"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            setClientToDelete(client.id);
                          }}
                          title="Excluir Cliente"
                          className="p-2 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-full transition-all"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="px-6 py-12 text-center text-gray-500 text-sm">
                    Nenhum cliente encontrado.
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Document Section */}
          <div className="lg:col-span-1">
            {selectedClient ? (
              <div
                key={selectedClient.id}
                className="bg-white border border-[#E5E7EB] rounded-xl shadow-sm p-6 sticky top-24"
              >
                <div className="flex items-center justify-between mb-6">
                    <h3 className="font-semibold flex items-center gap-2">
                      <FileText className="w-5 h-5 text-[#1A1A1A]" />
                      Documentos
                    </h3>
                    <button 
                      onClick={() => setSelectedClient(null)}
                      className="text-gray-400 hover:text-[#1A1A1A]"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                  
                  <div className="mb-6">
                    <p className="text-xs text-gray-500 uppercase font-bold tracking-widest mb-1">Cliente</p>
                    <p className="text-lg font-medium">{selectedClient.name}</p>
                  </div>

                  <div className="mb-6">
                    <label className="block text-xs font-bold text-gray-500 uppercase tracking-widest mb-2">Adicionar Documento</label>
                    <div className="space-y-2">
                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={selectedClientDocInput}
                          onChange={(e) => setSelectedClientDocInput(e.target.value)}
                          onKeyPress={(e) => e.key === 'Enter' && handleAddDocumentToClient()}
                          placeholder="Nome do documento..."
                          className="flex-1 px-3 py-2 bg-[#F9FAFB] border border-[#E5E7EB] rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#1A1A1A]/10"
                        />
                        <button
                          onClick={handleAddDocumentToClient}
                          className="p-2 bg-[#1A1A1A] text-white rounded-lg hover:bg-[#333333] transition-colors"
                        >
                          <Plus className="w-4 h-4" />
                        </button>
                      </div>
                      <div className="flex items-center gap-2">
                        <label className={`flex items-center gap-2 px-3 py-1.5 rounded-lg border text-xs font-medium cursor-pointer transition-all ${
                          selectedClientDocFile ? 'bg-green-50 border-green-200 text-green-700' : 'bg-white border-[#E5E7EB] text-gray-600 hover:bg-gray-50'
                        }`}>
                          <Paperclip className="w-3.5 h-3.5" />
                          {selectedClientDocFile ? 'Arquivo Anexado' : 'Anexar Arquivo (Opcional)'}
                          <input
                            type="file"
                            className="hidden"
                            onChange={async (e) => {
                              const file = e.target.files?.[0];
                              if (file) {
                                const read = await handleFileRead(file);
                                setSelectedClientDocFile(read);
                              }
                            }}
                          />
                        </label>
                        {selectedClientDocFile && (
                          <button 
                            onClick={() => setSelectedClientDocFile(null)}
                            className="text-gray-400 hover:text-red-600"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="space-y-3">
                    {documents.length > 0 ? (
                      documents.map((doc) => (
                        <div 
                          key={doc.id}
                          className="flex items-center gap-3 p-3 bg-[#F9FAFB] rounded-lg border border-[#E5E7EB] text-sm group"
                        >
                          <FileText className="w-4 h-4 text-gray-400" />
                          <span className="flex-1 truncate">{doc.name}</span>
                          <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-all">
                            {doc.file_data && (
                              <>
                                <button
                                  onClick={() => setPreviewDoc(doc)}
                                  className="p-1 text-gray-400 hover:text-indigo-600"
                                  title="Visualizar"
                                >
                                  <Eye className="w-3.5 h-3.5" />
                                </button>
                                <a
                                  href={doc.file_data}
                                  download={doc.name}
                                  className="p-1 text-gray-400 hover:text-blue-600"
                                  title="Baixar anexo"
                                >
                                  <Download className="w-3.5 h-3.5" />
                                </a>
                              </>
                            )}
                            <button
                              onClick={() => handleDeleteDocument(doc.id)}
                              className="p-1 text-gray-400 hover:text-red-600"
                              title="Remover documento"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      ))
                    ) : (
                      <div className="text-center py-8 border-2 border-dashed border-[#E5E7EB] rounded-lg">
                        <p className="text-sm text-gray-400">Nenhum documento anexado.</p>
                      </div>
                    )}
                  </div>

                  <div className="mt-8 pt-6 border-t border-[#E5E7EB]">
                    <div className="flex items-center justify-between mb-4">
                      <h3 className="font-semibold flex items-center gap-2">
                        <Pencil className="w-4 h-4 text-[#1A1A1A]" />
                        Bloco de Notas
                      </h3>
                      <button
                        onClick={handleSaveNotes}
                        disabled={isSavingNotes}
                        className={`flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider px-3 py-1.5 rounded-lg transition-all ${
                          isSavingNotes ? 'bg-gray-100 text-gray-400' : 'bg-[#1A1A1A] text-white hover:bg-[#333333]'
                        }`}
                      >
                        <Save className="w-3 h-3" />
                        {isSavingNotes ? 'Salvando...' : 'Salvar'}
                      </button>
                    </div>
                    <textarea
                      value={clientNotes}
                      onChange={(e) => setClientNotes(e.target.value)}
                      placeholder="Anote informações importantes sobre o cliente aqui..."
                      className="w-full h-40 p-4 bg-[#F9FAFB] border border-[#E5E7EB] rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#1A1A1A]/10 resize-none custom-scrollbar"
                    />
                  </div>
                </div>
              ) : (
                <div className="bg-[#F9FAFB] border-2 border-dashed border-[#E5E7EB] rounded-xl p-12 text-center sticky top-24">
                  <User className="w-12 h-12 text-gray-300 mx-auto mb-4" />
                  <p className="text-sm text-gray-500">Selecione um cliente para visualizar seus documentos.</p>
                </div>
              )}
            </div>
          </div>
        </main>

      {/* New Client Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            onClick={() => setIsModalOpen(false)}
            className="absolute inset-0 bg-black/40 backdrop-blur-sm"
          />
          <div
            className="relative bg-white rounded-2xl shadow-2xl w-full max-w-lg max-h-[90vh] flex flex-col overflow-hidden"
          >
            <div className="px-6 py-4 border-b border-[#E5E7EB] flex items-center justify-between shrink-0">
                <h3 className="text-lg font-semibold">Cadastrar Novo Cliente</h3>
                <button onClick={() => setIsModalOpen(false)} className="text-gray-400 hover:text-[#1A1A1A]">
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleCreateClient} className="p-6 space-y-6 overflow-y-auto custom-scrollbar">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Nome Completo</label>
                  <input
                    required
                    type="text"
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    className="w-full px-4 py-2 border border-[#E5E7EB] rounded-lg focus:ring-2 focus:ring-[#1A1A1A]/10 focus:outline-none"
                    placeholder="Ex: João Silva"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Data da {firmSettings.custom_exam_label}</label>
                  <input
                    type="date"
                    value={newMedicalExamDate}
                    onChange={(e) => setNewMedicalExamDate(e.target.value)}
                    className="w-full px-4 py-2 border border-[#E5E7EB] rounded-lg focus:ring-2 focus:ring-[#1A1A1A]/10 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Data da Audiência / Prazo</label>
                  <input
                    type="date"
                    value={newDeadline}
                    onChange={(e) => setNewDeadline(e.target.value)}
                    className="w-full px-4 py-2 border border-[#E5E7EB] rounded-lg focus:ring-2 focus:ring-[#1A1A1A]/10 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Modalidade</label>
                  <select
                    value={newModality}
                    onChange={(e) => setNewModality(e.target.value as any)}
                    className="w-full px-4 py-2 border border-[#E5E7EB] rounded-lg focus:ring-2 focus:ring-[#1A1A1A]/10 focus:outline-none bg-white"
                  >
                    <option value="Presencial">Presencial</option>
                    <option value="Online">Online</option>
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Status Inicial</label>
                  <select
                    value={newStatus}
                    onChange={(e) => setNewStatus(e.target.value as any)}
                    className="w-full px-4 py-2 border border-[#E5E7EB] rounded-lg focus:ring-2 focus:ring-[#1A1A1A]/10 focus:outline-none bg-white"
                  >
                    <option value="Em andamento">Em andamento</option>
                    <option value="Finalizado">Finalizado</option>
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Documentos</label>
                  <div className="space-y-2 mb-3">
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={currentDocInput}
                        onChange={(e) => setCurrentDocInput(e.target.value)}
                        onKeyPress={(e) => e.key === 'Enter' && (e.preventDefault(), addDocToForm())}
                        className="flex-1 px-4 py-2 border border-[#E5E7EB] rounded-lg focus:ring-2 focus:ring-[#1A1A1A]/10 focus:outline-none"
                        placeholder="Nome do documento..."
                      />
                      <button
                        type="button"
                        onClick={addDocToForm}
                        className="bg-[#F3F4F6] text-[#1A1A1A] px-4 py-2 rounded-lg hover:bg-[#E5E7EB] transition-colors"
                      >
                        Adicionar
                      </button>
                    </div>
                    <div className="flex items-center gap-2">
                      <label className={`flex items-center gap-2 px-3 py-1.5 rounded-lg border text-xs font-medium cursor-pointer transition-all ${
                        currentDocFile ? 'bg-green-50 border-green-200 text-green-700' : 'bg-white border-[#E5E7EB] text-gray-600 hover:bg-gray-50'
                      }`}>
                        <Paperclip className="w-3.5 h-3.5" />
                        {currentDocFile ? 'Arquivo Anexado' : 'Anexar Arquivo (Opcional)'}
                        <input
                          type="file"
                          className="hidden"
                          onChange={async (e) => {
                            const file = e.target.files?.[0];
                            if (file) {
                              const read = await handleFileRead(file);
                              setCurrentDocFile(read);
                            }
                          }}
                        />
                      </label>
                      {currentDocFile && (
                        <button 
                          type="button"
                          onClick={() => setCurrentDocFile(null)}
                          className="text-gray-400 hover:text-red-600"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                  
                  <div className="space-y-2 max-h-32 overflow-y-auto pr-2">
                    {newDocs.map((doc, index) => (
                      <div key={index} className="flex items-center justify-between bg-[#F9FAFB] px-3 py-2 rounded-lg border border-[#E5E7EB] text-sm">
                        <div className="flex items-center gap-2 truncate">
                          <span className="truncate">{doc.name}</span>
                          {doc.file_data && <Paperclip className="w-3 h-3 text-blue-500 shrink-0" />}
                        </div>
                        <button
                          type="button"
                          onClick={() => removeDocFromForm(index)}
                          className="text-gray-400 hover:text-red-600"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="pt-4 flex gap-3">
                  <button
                    type="button"
                    onClick={() => setIsModalOpen(false)}
                    className="flex-1 px-4 py-2 border border-[#E5E7EB] rounded-lg text-gray-700 hover:bg-[#F9FAFB] transition-colors font-medium"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    className="flex-1 px-4 py-2 bg-[#1A1A1A] text-white rounded-lg hover:bg-[#333333] transition-colors font-medium"
                  >
                    Salvar Cliente
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

      {/* Edit Client Modal */}
      {isEditModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            onClick={() => setIsEditModalOpen(false)}
            className="absolute inset-0 bg-black/40 backdrop-blur-sm"
          />
          <div
            className="relative bg-white rounded-2xl shadow-2xl w-full max-w-lg max-h-[90vh] flex flex-col overflow-hidden"
          >
            <div className="px-6 py-4 border-b border-[#E5E7EB] flex items-center justify-between shrink-0">
                <h3 className="text-lg font-semibold">Editar Cliente</h3>
                <button onClick={() => setIsEditModalOpen(false)} className="text-gray-400 hover:text-[#1A1A1A]">
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleUpdateClient} className="p-6 space-y-6 overflow-y-auto custom-scrollbar">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Nome Completo</label>
                  <input
                    required
                    type="text"
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    className="w-full px-4 py-2 border border-[#E5E7EB] rounded-lg focus:ring-2 focus:ring-[#1A1A1A]/10 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Data da {firmSettings.custom_exam_label}</label>
                  <input
                    type="date"
                    value={editMedicalExamDate}
                    onChange={(e) => setEditMedicalExamDate(e.target.value)}
                    className="w-full px-4 py-2 border border-[#E5E7EB] rounded-lg focus:ring-2 focus:ring-[#1A1A1A]/10 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Data da Audiência / Prazo</label>
                  <input
                    type="date"
                    value={editDeadline}
                    onChange={(e) => setEditDeadline(e.target.value)}
                    className="w-full px-4 py-2 border border-[#E5E7EB] rounded-lg focus:ring-2 focus:ring-[#1A1A1A]/10 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Modalidade</label>
                  <select
                    value={editModality}
                    onChange={(e) => setEditModality(e.target.value as any)}
                    className="w-full px-4 py-2 border border-[#E5E7EB] rounded-lg focus:ring-2 focus:ring-[#1A1A1A]/10 focus:outline-none bg-white"
                  >
                    <option value="Presencial">Presencial</option>
                    <option value="Online">Online</option>
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Status</label>
                  <select
                    value={editStatus}
                    onChange={(e) => setEditStatus(e.target.value as any)}
                    className="w-full px-4 py-2 border border-[#E5E7EB] rounded-lg focus:ring-2 focus:ring-[#1A1A1A]/10 focus:outline-none bg-white"
                  >
                    <option value="Em andamento">Em andamento</option>
                    <option value="Finalizado">Finalizado</option>
                  </select>
                </div>

                <div className="pt-4 flex gap-3">
                  <button
                    type="button"
                    onClick={() => setIsEditModalOpen(false)}
                    className="flex-1 px-4 py-2 border border-[#E5E7EB] rounded-lg text-gray-700 hover:bg-[#F9FAFB] transition-colors font-medium"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    className="flex-1 px-4 py-2 bg-[#1A1A1A] text-white rounded-lg hover:bg-[#333333] transition-colors font-medium"
                  >
                    Atualizar Cliente
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

      {/* File Preview Modal */}
      {previewDoc && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 sm:p-8">
          <div
            onClick={() => setPreviewDoc(null)}
            className="absolute inset-0 bg-black/60 backdrop-blur-md"
          />
          <div
            className="relative bg-white rounded-2xl shadow-2xl w-full max-w-5xl h-full flex flex-col overflow-hidden"
          >
            <div className="px-6 py-4 border-b border-[#E5E7EB] flex items-center justify-between shrink-0">
                <div className="flex items-center gap-3">
                  <FileText className="w-5 h-5 text-[#1A1A1A]" />
                  <h3 className="text-lg font-semibold truncate max-w-md">{previewDoc.name}</h3>
                </div>
                <div className="flex items-center gap-4">
                  <button
                    onClick={() => {
                      if (previewUrl) {
                        window.open(previewUrl, '_blank');
                      }
                    }}
                    className="flex items-center gap-2 text-sm font-medium text-indigo-600 hover:text-indigo-800"
                  >
                    <Eye className="w-4 h-4" />
                    Abrir em Nova Aba
                  </button>
                  
                  <div className="w-px h-4 bg-gray-200 mx-1" />
                  
                  <button
                    onClick={() => setImageRotation(prev => (prev + 90) % 360)}
                    className="flex items-center gap-2 text-sm font-medium text-indigo-600 hover:text-indigo-800"
                    title="Rotacionar"
                  >
                    <RotateCw className="w-4 h-4" />
                    Girar
                  </button>

                  <div className="w-px h-4 bg-gray-200 mx-1" />

                  <a
                    href={previewDoc.file_data}
                    download={previewDoc.name}
                    className="flex items-center gap-2 text-sm font-medium text-gray-600 hover:text-[#1A1A1A]"
                  >
                    <Download className="w-4 h-4" />
                    Baixar
                  </a>
                  <button onClick={() => setPreviewDoc(null)} className="text-gray-400 hover:text-[#1A1A1A]">
                    <X className="w-6 h-6" />
                  </button>
                </div>
              </div>

              <div className="flex-1 bg-gray-100 overflow-hidden flex items-center justify-center">
                {!previewUrl ? (
                  <div className="flex flex-col items-center">
                    <div className="w-10 h-10 border-4 border-indigo-200 border-t-indigo-600 rounded-full animate-spin mb-4"></div>
                    <p className="text-sm text-gray-500 font-medium">Preparando visualização...</p>
                  </div>
                ) : previewDoc.file_type?.startsWith('image/') ? (
                  <div className="p-4 w-full h-full flex items-center justify-center overflow-auto">
                    <img 
                      src={previewUrl} 
                      alt={previewDoc.name}
                      className="max-w-full max-h-full object-contain shadow-lg rounded-lg transition-transform duration-300"
                      style={{ transform: `rotate(${imageRotation}deg)` }}
                      referrerPolicy="no-referrer"
                    />
                  </div>
                ) : previewDoc.file_type === 'application/pdf' ? (
                  <PDFViewer data={previewDoc.file_data || ''} />
                ) : (
                  <div className="text-center bg-white p-12 rounded-2xl shadow-sm max-w-md">
                    <FileText className="w-16 h-16 text-gray-200 mx-auto mb-4" />
                    <h4 className="text-lg font-medium mb-2">Visualização não disponível</h4>
                    <p className="text-sm text-gray-500 mb-6">
                      Este tipo de arquivo ({previewDoc.file_type || 'desconhecido'}) não pode ser visualizado diretamente.
                    </p>
                    <a
                      href={previewDoc.file_data}
                      download={previewDoc.name}
                      className="inline-flex items-center gap-2 px-6 py-3 bg-[#1A1A1A] text-white rounded-xl font-medium hover:bg-[#333333] transition-all"
                    >
                      <Download className="w-4 h-4" />
                      Baixar para ver
                    </a>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

      {/* Delete Confirmation Modal */}
      {clientToDelete !== null && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
          <div
            onClick={() => setClientToDelete(null)}
            className="absolute inset-0 bg-black/40 backdrop-blur-sm"
          />
          <div
            className="relative bg-white rounded-xl shadow-2xl w-full max-sm p-6 text-center"
          >
            <div className="w-16 h-16 bg-red-100 text-red-600 rounded-full flex items-center justify-center mx-auto mb-4">
                <Trash2 className="w-8 h-8" />
              </div>
              <h3 className="text-lg font-bold mb-2">Confirmar Exclusão</h3>
              <p className="text-gray-500 text-sm mb-6">
                Tem certeza que deseja excluir este cliente? Esta ação não pode ser desfeita.
              </p>
              <div className="flex gap-3">
                <button
                  onClick={() => setClientToDelete(null)}
                  className="flex-1 px-4 py-2 border border-[#E5E7EB] rounded-lg text-gray-700 hover:bg-[#F9FAFB] transition-colors font-medium"
                >
                  Cancelar
                </button>
                <button
                  onClick={() => handleDeleteClient(clientToDelete)}
                  className="flex-1 px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors font-medium"
                >
                  Excluir
                </button>
              </div>
            </div>
          </div>
        )}

      {/* Admin Dashboard */}
      {isAdminDashboardOpen && token && (
        <AdminDashboard 
          token={token} 
          onClose={() => setIsAdminDashboardOpen(false)} 
        />
      )}

      {/* Subscription Modal */}
      {(isSubscriptionExpired || isBlocked || isSubscriptionModalOpen) && user && (
        <SubscriptionModal 
          user={user} 
          onLogout={handleLogout}
          onSuccess={(newUser, newToken) => {
            setUser(newUser);
            setToken(newToken);
            setIsSubscriptionExpired(false);
            setIsBlocked(false);
            setIsSubscriptionModalOpen(false);
            // Refresh data
            fetchClients();
            fetchSettings();
          }}
          onClose={!isSubscriptionExpired && !isBlocked ? () => setIsSubscriptionModalOpen(false) : undefined}
        />
      )}

      {/* Settings Modal */}
      {isSettingsModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
          <div
            className="bg-white rounded-2xl shadow-xl w-full max-w-md overflow-hidden"
          >
            <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between">
              <h3 className="text-lg font-bold text-gray-900">Configurações do Escritório</h3>
              <button onClick={() => setIsSettingsModalOpen(false)} className="text-gray-400 hover:text-gray-600">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 space-y-6">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Nome do Escritório</label>
                <input
                  type="text"
                  value={editFirmName || ''}
                  onChange={(e) => setEditFirmName(e.target.value)}
                  className="w-full px-4 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none"
                  placeholder="Ex: Gestão Jurídica"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Logo do Escritório</label>
                <div className="flex items-center gap-4">
                  <div className="w-20 h-20 bg-gray-100 rounded-lg flex items-center justify-center overflow-hidden border border-gray-200">
                    {editFirmLogo ? (
                      <img src={editFirmLogo} alt="Preview" className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                    ) : (
                      <ImageIcon className="w-8 h-8 text-gray-300" />
                    )}
                  </div>
                  <div className="flex-1">
                    <label className="cursor-pointer inline-flex items-center gap-2 px-4 py-2 bg-white border border-gray-200 rounded-lg text-sm font-medium text-gray-700 hover:bg-gray-50 transition-colors">
                      <Paperclip className="w-4 h-4" />
                      Selecionar Logo
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) {
                            const reader = new FileReader();
                            reader.onloadend = () => {
                              setEditFirmLogo(reader.result as string);
                            };
                            reader.readAsDataURL(file);
                          }
                        }}
                      />
                    </label>
                    {editFirmLogo && (
                      <button
                        onClick={() => setEditFirmLogo(null)}
                        className="block mt-2 text-xs text-red-500 hover:underline"
                      >
                        Remover Logo
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>
            <div className="px-6 py-4 bg-gray-50 flex justify-end gap-3">
              <button
                onClick={() => setIsSettingsModalOpen(false)}
                className="px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-100 rounded-lg transition-colors"
              >
                Cancelar
              </button>
              <button
                onClick={handleUpdateSettings}
                className="px-4 py-2 bg-indigo-600 text-white text-sm font-medium rounded-lg hover:bg-indigo-700 transition-colors flex items-center gap-2"
              >
                <Save className="w-4 h-4" />
                Salvar Alterações
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
