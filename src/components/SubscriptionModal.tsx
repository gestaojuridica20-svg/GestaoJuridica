import React, { useState, useEffect } from 'react';
import { CreditCard, CheckCircle, Copy, Loader2, AlertCircle, X, QrCode as QrCodeIcon } from 'lucide-react';
import QRCode from 'qrcode';
import { generatePixPayload } from '../utils/pix';

interface SubscriptionModalProps {
  user: any;
  onSuccess: (newUser: any, newToken: string) => void;
  onLogout: () => void;
  onClose?: () => void;
}

export default function SubscriptionModal({ user, onSuccess, onLogout, onClose }: SubscriptionModalProps) {
  const [loading, setLoading] = useState(false);
  const [loadingPix, setLoadingPix] = useState(true);
  const [pixKey, setPixKey] = useState('');
  const [platformPrice, setPlatformPrice] = useState('99.90');
  const [pixPayload, setPixPayload] = useState('');
  const [qrCodeUrl, setQrCodeUrl] = useState('');
  const [notified, setNotified] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState('');

  const [selectedPlan, setSelectedPlan] = useState<'basic' | 'professional' | 'premium'>('premium');

  const plans = [
    { id: 'basic', name: 'Básico', price: '19.90', limit: '5 clientes', color: 'bg-blue-50 text-blue-700 border-blue-100' },
    { id: 'professional', name: 'Profissional', price: '49.90', limit: '15 clientes', color: 'bg-indigo-50 text-indigo-700 border-indigo-100' },
    { id: 'premium', name: 'Premium', price: '89.90', limit: 'Ilimitado', color: 'bg-emerald-50 text-emerald-700 border-emerald-100' },
  ];

  useEffect(() => {
    fetchPixKey();
  }, []);

  useEffect(() => {
    if (pixKey) {
      const plan = plans.find(p => p.id === selectedPlan);
      const price = plan ? parseFloat(plan.price) : 89.90;
      
      const payload = generatePixPayload(
        pixKey, 
        "Gestão Jurídica", 
        "SAO PAULO", 
        price
      );
      setPixPayload(payload);
      
      QRCode.toDataURL(payload, {
        width: 400,
        margin: 2,
        color: {
          dark: '#4f46e5',
          light: '#ffffff'
        }
      }).then(setQrCodeUrl);
    }
  }, [selectedPlan, pixKey]);

  const fetchPixKey = async () => {
    setLoadingPix(true);
    try {
      const res = await fetch('/api/payments/pix-key', {
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        }
      });
      
      if (!res.ok) {
        const text = await res.text();
        console.error(`PIX Key fetch failed (${res.status}):`, text);
        setError(`Erro ao carregar chave PIX (${res.status})`);
        return;
      }

      const data = await res.json();
      setPixKey(data.pix_key);
    } catch (err) {
      console.error('PIX Key fetch error:', err);
      setError('Erro de conexão ao carregar chave PIX');
    } finally {
      setLoadingPix(false);
    }
  };

  const handleNotifyPayment = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/payments/notify', {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        },
        body: JSON.stringify({ userId: user.id, email: user.email, plan: selectedPlan })
      });
      
      const contentType = res.headers.get("content-type");
      let data;
      
      if (contentType && contentType.includes("application/json")) {
        data = await res.json();
      } else {
        const text = await res.text();
        throw new Error(text.substring(0, 100) || `Erro do servidor (${res.status})`);
      }
      
      if (res.ok) {
        setNotified(true);
        // Automatic unlock: update local storage and call onSuccess
        if (data.token && data.user) {
          localStorage.setItem('token', data.token);
          localStorage.setItem('user', JSON.stringify(data.user));
          
          // Small delay to show success state before closing
          setTimeout(() => {
            onSuccess(data.user, data.token);
          }, 2000);
        }
      } else {
        setError(data.error || 'Erro ao processar pagamento');
      }
    } catch (error) {
      console.error('Notify error:', error);
      setError('Erro ao notificar pagamento. Tente novamente.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[200] bg-black/60 backdrop-blur-md flex items-center justify-center p-2 sm:p-4 overflow-y-auto">
      <div
        className="bg-white rounded-3xl shadow-2xl w-full max-w-lg my-auto overflow-hidden"
      >
        <div className="p-4 sm:p-6 md:p-8">
          <div className="flex flex-col items-center text-center mb-4 sm:mb-6">
            <div className="w-12 h-12 bg-amber-100 rounded-xl flex items-center justify-center mb-3 relative">
              <AlertCircle className="text-amber-600 w-6 h-6" />
              {onClose && (
                <button 
                  onClick={onClose}
                  className="absolute -top-2 -right-2 p-1 bg-white border border-gray-200 rounded-full text-gray-400 hover:text-gray-600 shadow-sm"
                >
                  <X className="w-3 h-3" />
                </button>
              )}
            </div>
            <h2 className="text-xl sm:text-2xl font-bold text-gray-900">Assinatura Expirada</h2>
            <p className="text-gray-500 mt-1 text-sm">
              Realize o pagamento para liberar o acesso total.
            </p>
          </div>

          {!notified ? (
            <div className="space-y-4 sm:space-y-6">
              <div className="grid grid-cols-3 gap-2 mb-4">
                {plans.map((plan) => (
                  <button
                    key={plan.id}
                    onClick={() => setSelectedPlan(plan.id as any)}
                    className={`p-3 rounded-2xl border-2 transition-all text-center flex flex-col items-center justify-center gap-1 ${
                      selectedPlan === plan.id 
                        ? 'border-indigo-600 bg-indigo-50 shadow-md' 
                        : 'border-gray-100 bg-gray-50 hover:border-gray-200'
                    }`}
                  >
                    <span className={`text-[10px] font-bold uppercase ${selectedPlan === plan.id ? 'text-indigo-600' : 'text-gray-400'}`}>
                      {plan.name}
                    </span>
                    <span className="text-sm font-bold text-gray-900">R$ {plan.price}</span>
                    <span className="text-[9px] text-gray-500 leading-tight">{plan.limit}</span>
                  </button>
                ))}
              </div>

              <div className="bg-gray-50 rounded-2xl p-4 sm:p-6 border border-gray-100">
                <div className="flex items-center justify-between mb-3 sm:mb-4">
                  <span className="text-gray-600 font-medium text-sm">Plano Selecionado</span>
                  <span className="text-xl sm:text-2xl font-bold text-gray-900">R$ {plans.find(p => p.id === selectedPlan)?.price}</span>
                </div>
                
                {loadingPix ? (
                  <div className="flex flex-col items-center justify-center py-8">
                    <Loader2 className="w-8 h-8 text-indigo-600 animate-spin mb-3" />
                    <p className="text-xs text-gray-500">Gerando QR Code...</p>
                  </div>
                ) : error ? (
                  <div className="flex flex-col items-center justify-center py-8 text-center">
                    <AlertCircle className="w-8 h-8 text-red-500 mb-3" />
                    <p className="text-xs text-red-600 font-medium">{error}</p>
                    <button 
                      onClick={fetchPixKey}
                      className="mt-2 text-indigo-600 hover:text-indigo-700 text-xs font-medium underline"
                    >
                      Tentar novamente
                    </button>
                  </div>
                ) : (
                  <>
                    <div className="flex flex-col items-center gap-3 mb-4 sm:mb-6">
                      <div className="p-3 bg-white border-2 border-indigo-100 rounded-2xl shadow-sm">
                        {qrCodeUrl ? (
                          <img src={qrCodeUrl} alt="QR Code PIX" className="w-32 h-32 sm:w-40 sm:h-40" referrerPolicy="no-referrer" />
                        ) : (
                          <div className="w-32 h-32 sm:w-40 sm:h-40 flex items-center justify-center bg-gray-50 rounded-lg">
                            <QrCodeIcon className="w-10 h-10 text-gray-300" />
                          </div>
                        )}
                      </div>
                      <div className="text-center">
                        <p className="text-[10px] text-gray-400 uppercase font-bold mb-0.5">Chave PIX (Nubank)</p>
                        <p className="text-xs sm:text-sm font-mono font-bold text-indigo-600">{pixKey}</p>
                      </div>
                    </div>

                    <div className="p-3 bg-white border border-gray-200 rounded-xl mb-3">
                      <p className="text-[10px] text-gray-400 uppercase font-bold mb-1">Copia e Cola</p>
                      <div className="flex items-center justify-between gap-2">
                        <code className="text-[9px] text-gray-600 truncate flex-1">{pixPayload}</code>
                        <button 
                          onClick={() => {
                            navigator.clipboard.writeText(pixPayload);
                            setCopied(true);
                            setTimeout(() => setCopied(false), 2000);
                          }}
                          className="p-1.5 hover:bg-gray-50 rounded-lg transition-colors text-gray-400 hover:text-indigo-600"
                        >
                          {copied ? <CheckCircle className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                        </button>
                      </div>
                    </div>
                  </>
                )}
                
                <ul className="space-y-2">
                  <li className="flex items-center gap-2 text-xs text-gray-600">
                    <CheckCircle className="w-3.5 h-3.5 text-emerald-500" />
                    Acesso ilimitado a clientes e documentos
                  </li>
                </ul>
              </div>

              <button
                onClick={handleNotifyPayment}
                disabled={loading}
                className="w-full py-3.5 bg-indigo-600 text-white rounded-xl font-bold hover:bg-indigo-700 transition-all shadow-lg shadow-indigo-100 flex items-center justify-center gap-2 disabled:opacity-50"
              >
                {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : <CheckCircle className="w-5 h-5" />}
                Já realizei o pagamento
              </button>
              
              <button
                onClick={onLogout}
                className="w-full py-1 text-gray-400 text-xs hover:text-gray-600 transition-colors"
              >
                Sair da conta
              </button>
            </div>
          ) : (
            <div className="space-y-6 flex flex-col items-center text-center">
              <div className="w-20 h-20 bg-emerald-100 rounded-full flex items-center justify-center mb-2">
                <CheckCircle className="w-10 h-10 text-emerald-600" />
              </div>
              <div>
                <h3 className="text-xl font-bold text-gray-900">Pagamento Notificado!</h3>
                <p className="text-gray-500 mt-2">
                  Recebemos sua notificação. Seu acesso foi liberado automaticamente enquanto conferimos o comprovante.
                </p>
              </div>

              <div className="w-full p-4 bg-emerald-50 rounded-2xl border border-emerald-100">
                <p className="text-sm text-emerald-900 font-medium">
                  Aguarde um momento, estamos redirecionando você para o painel...
                </p>
              </div>

              <button
                onClick={onLogout}
                className="w-full py-4 bg-gray-900 text-white rounded-xl font-bold hover:bg-black transition-all"
              >
                Entendi
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
