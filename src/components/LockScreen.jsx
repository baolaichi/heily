import React, { useState } from 'react';
import { Lock, Eye, EyeOff, KeyRound, ArrowRight, ShieldCheck } from 'lucide-react';

const CORRECT_PASSWORD = 'B12@ao_H09!uong26';

export default function LockScreen({ onUnlock }) {
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [isShaking, setIsShaking] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);

  const handleUnlock = (e) => {
    e.preventDefault();

    if (password === CORRECT_PASSWORD) {
      setIsSuccess(true);
      setErrorMsg('');

      if (rememberMe) {
        localStorage.setItem('heily_authenticated', 'true');
      }

      setTimeout(() => {
        onUnlock();
      }, 400);
    } else {
      setIsShaking(true);
      setErrorMsg('Mật khẩu không đúng. Vui lòng kiểm tra lại.');
      setTimeout(() => setIsShaking(false), 600);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-slate-100 relative overflow-hidden select-none">
      <div
        className={`bg-white rounded-2xl p-6 sm:p-8 max-w-sm w-full border border-slate-200 shadow-lg relative z-20 text-center transition-all ${
          isShaking ? 'animate-shake' : ''
        }`}
      >
        <div className="flex justify-center mb-4">
          <div className="w-12 h-12 rounded-2xl bg-slate-900 text-white flex items-center justify-center shadow-sm">
            {isSuccess ? <ShieldCheck className="w-6 h-6 text-emerald-400" /> : <Lock className="w-5 h-5" />}
          </div>
        </div>

        <h2 className="text-xl font-sans font-bold text-slate-900 mb-5">
          Đăng nhập
        </h2>

        <form onSubmit={handleUnlock} className="space-y-4">
          <div className="relative">
            <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
              <KeyRound className="w-4 h-4" />
            </div>

            <input
              type={showPassword ? 'text' : 'password'}
              placeholder="Nhập mật khẩu..."
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                if (errorMsg) setErrorMsg('');
              }}
              autoFocus
              className="w-full pl-10 pr-10 py-3 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-400 focus:border-slate-400 font-medium transition"
            />

            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-slate-400 hover:text-slate-700 transition cursor-pointer"
              title={showPassword ? 'Ẩn mật khẩu' : 'Xem mật khẩu'}
            >
              {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>

          {errorMsg && (
            <div className="text-xs text-red-600 bg-red-50 p-2.5 rounded-xl border border-red-200 font-medium">
              {errorMsg}
            </div>
          )}

          <div className="flex items-center justify-between text-xs text-slate-500 px-0.5">
            <label className="flex items-center space-x-2 cursor-pointer">
              <input
                type="checkbox"
                checked={rememberMe}
                onChange={(e) => setRememberMe(e.target.checked)}
                className="rounded border-slate-300 text-slate-800 focus:ring-slate-400 w-3.5 h-3.5"
              />
              <span>Ghi nhớ thiết bị</span>
            </label>
          </div>

          <button
            type="submit"
            disabled={isSuccess}
            className={`w-full py-3 rounded-xl font-sans font-semibold text-sm text-white shadow-sm transition-all duration-200 flex items-center justify-center space-x-2 cursor-pointer ${
              isSuccess
                ? 'bg-emerald-600'
                : 'bg-slate-900 hover:bg-slate-800 active:scale-99'
            }`}
          >
            {isSuccess ? (
              <>
                <ShieldCheck className="w-4 h-4 text-white" />
                <span>Đang đăng nhập...</span>
              </>
            ) : (
              <>
                <span>Đăng nhập</span>
                <ArrowRight className="w-4 h-4" />
              </>
            )}
          </button>
        </form>
      </div>

      <style>{`
        @keyframes shake {
          0%, 100% { transform: translateX(0); }
          20%, 60% { transform: translateX(-8px); }
          40%, 80% { transform: translateX(8px); }
        }
        .animate-shake {
          animation: shake 0.5s ease-in-out;
        }
      `}</style>
    </div>
  );
}
