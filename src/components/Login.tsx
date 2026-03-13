import React, { useState, useEffect } from 'react';
import { User, Lock, Loader2, Scale, Download } from 'lucide-react';

interface LoginProps {
  onLogin: (token: string, user: any) => void;
}

export default function Login({ onLogin }: LoginProps) {
  const [isRegister, setIsRegister] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);
  const [showTerms, setShowTerms] = useState(false);

  useEffect(() => {
    const handleBeforeInstallPrompt = (e: any) => {
      e.preventDefault();
      setDeferredPrompt(e);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    };
  }, []);

  const handleInstallClick = async () => {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === 'accepted') {
      setDeferredPrompt(null);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    const endpoint = isRegister ? '/api/auth/register' : '/api/auth/login';

    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });

      const contentType = response.headers.get("content-type");
      let data;
      
      if (contentType && contentType.includes("application/json")) {
        data = await response.json();
      } else {
        const text = await response.text();
        if (!response.ok) {
          throw new Error(text.substring(0, 100) || `Erro do servidor (${response.status})`);
        }
        throw new Error("Resposta inesperada do servidor");
      }

      if (data.subscription_expired) {
        // If expired, we still "log in" but App.tsx will show the modal
        onLogin(data.token || '', data.user);
        return;
      }

      if (!response.ok) {
        throw new Error(data.error || 'Erro ao processar solicitação');
      }

      onLogin(data.token, data.user);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#f5f5f4] flex items-center justify-center p-4">
      <div 
        className="w-full max-w-md bg-white rounded-3xl shadow-xl overflow-hidden"
      >
        <div className="p-8">
          <div className="flex flex-col items-center mb-8">
            <div className="w-16 h-16 bg-indigo-600 rounded-2xl flex items-center justify-center mb-4 shadow-lg shadow-indigo-200">
              <Scale className="text-white w-8 h-8" />
            </div>
            <h1 className="text-2xl font-bold text-gray-900">Plataforma de Gestão Jurídica</h1>
            <p className="text-gray-500 text-sm">
              {isRegister ? 'Crie sua conta e ganhe 3 dias grátis' : 'Acesse sua conta para continuar'}
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-6">
            {error && (
              <div className="p-4 bg-red-50 border border-red-100 text-red-600 text-sm rounded-xl">
                {error}
              </div>
            )}

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">E-mail</label>
              <div className="relative">
                <User className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 w-5 h-5" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full pl-12 pr-4 py-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none transition-all"
                  placeholder="seu@email.com"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Senha</label>
              <div className="relative">
                <Lock className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 w-5 h-5" />
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full pl-12 pr-4 py-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none transition-all"
                  placeholder="••••••••"
                />
              </div>
            </div>

            {isRegister && (
              <div className="flex items-start gap-3">
                <input
                  type="checkbox"
                  id="terms"
                  required
                  className="mt-1 w-4 h-4 text-indigo-600 border-gray-300 rounded focus:ring-indigo-500"
                />
                <label htmlFor="terms" className="text-xs text-gray-500 leading-relaxed">
                  Eu li e aceito os <button type="button" className="text-indigo-600 font-semibold hover:underline" onClick={() => setShowTerms(true)}>Termos de Serviço</button> e a <button type="button" className="text-indigo-600 font-semibold hover:underline" onClick={() => setShowTerms(true)}>Política de Privacidade</button>.
                </label>
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full py-4 bg-indigo-600 text-white rounded-xl font-bold hover:bg-indigo-700 transition-all shadow-lg shadow-indigo-100 disabled:opacity-50 flex items-center justify-center gap-2"
            >
              {loading ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin" />
                  {isRegister ? 'Criando conta...' : 'Entrando...'}
                </>
              ) : (
                isRegister ? 'Criar Conta Grátis' : 'Acessar Plataforma'
              )}
            </button>
          </form>

          <div className="mt-6 text-center space-y-4">
            <button
              onClick={() => setIsRegister(!isRegister)}
              className="text-sm font-medium text-indigo-600 hover:text-indigo-800 transition-colors block w-full"
            >
              {isRegister ? 'Já tenho uma conta? Entrar' : 'Não tem conta? Criar conta agora'}
            </button>

            {deferredPrompt && (
              <button
                onClick={handleInstallClick}
                className="flex items-center justify-center gap-2 text-sm font-bold text-gray-600 hover:text-gray-900 transition-colors w-full py-3 border-2 border-dashed border-gray-200 rounded-xl hover:border-gray-300"
              >
                <Download className="w-4 h-4" />
                Instalar Aplicativo na Área de Trabalho
              </button>
            )}
          </div>

          <div className="mt-8 pt-8 border-top border-gray-100 text-center">
            <p className="text-xs text-gray-400">
              © 2026 Gestão Jurídica. Todos os direitos reservados.
              <br />
              Banco de dados local e seguro.
            </p>
          </div>
        </div>
      </div>

      {showTerms && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-lg max-h-[80vh] flex flex-col overflow-hidden">
            <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between">
              <h3 className="text-lg font-bold text-gray-900">Termos de Serviço</h3>
              <button onClick={() => setShowTerms(false)} className="text-gray-400 hover:text-gray-600">
                <Scale className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 overflow-y-auto text-sm text-gray-600 space-y-4">
              <p className="font-bold text-gray-900">1. Aceitação dos Termos</p>
              <p>Ao se cadastrar na plataforma Gestão Jurídica, você concorda em cumprir estes termos de serviço, todas as leis e regulamentos aplicáveis.</p>
              
              <p className="font-bold text-gray-900">2. Uso da Licença</p>
              <p>É concedida permissão para baixar temporariamente uma cópia dos materiais no site Gestão Jurídica apenas para visualização transitória pessoal e não comercial.</p>
              
              <p className="font-bold text-gray-900">3. Isenção de Responsabilidade</p>
              <p>Os materiais no site da Gestão Jurídica são fornecidos 'como estão'. Gestão Jurídica não oferece garantias, expressas ou implícitas, e por este meio isenta e nega todas as outras garantias.</p>
              
              <p className="font-bold text-gray-900">4. Limitações</p>
              <p>Em nenhum caso a Gestão Jurídica ou seus fornecedores serão responsáveis por quaisquer danos decorrentes do uso ou da incapacidade de usar os materiais.</p>
              
              <p className="font-bold text-gray-900">5. Precisão dos Materiais</p>
              <p>Os materiais exibidos no site da Gestão Jurídica podem incluir erros técnicos, tipográficos ou fotográficos. Gestão Jurídica não garante que qualquer material em seu site seja preciso, completo ou atual.</p>
            </div>
            <div className="px-6 py-4 bg-gray-50 flex justify-end">
              <button
                onClick={() => setShowTerms(false)}
                className="px-6 py-2 bg-indigo-600 text-white rounded-lg font-bold hover:bg-indigo-700 transition-all"
              >
                Entendi
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
