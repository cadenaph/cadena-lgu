import React, { ButtonHTMLAttributes, InputHTMLAttributes } from 'react';

// --- BUTTON ---
interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'ghost' | 'outline';
  isLoading?: boolean;
}

export const Button: React.FC<ButtonProps> = ({
  children,
  variant = 'primary',
  isLoading,
  className = '',
  ...props
}) => {
  const baseClasses = "inline-flex items-center justify-center gap-2 px-6 py-3 rounded-lg font-medium text-base transition-all duration-300 border focus:outline-none disabled:opacity-50 disabled:cursor-not-allowed active:scale-[0.98]";

  let variantClasses = "";
  if (variant === 'primary') {
    variantClasses = "bg-gradient-to-br from-accent-blue to-accent-purple text-white border-white/10 shadow-[0_4px_15px_rgba(0,102,255,0.2)] hover:shadow-[0_6px_20px_rgba(138,43,226,0.4)] hover:brightness-110";
  } else if (variant === 'secondary') {
    variantClasses = "bg-white/5 text-gray-100 border-white/10 hover:bg-white/10 hover:border-white/20";
  } else if (variant === 'ghost') {
    variantClasses = "bg-transparent text-gray-400 border-transparent hover:bg-white/5 hover:text-white";
  } else if (variant === 'outline') {
    variantClasses = "bg-transparent text-gray-100 border-white/20 hover:bg-white/5 hover:border-white/40";
  }

  return (
    <button
      className={`${baseClasses} ${variantClasses} ${className}`}
      disabled={isLoading || props.disabled}
      {...props}
    >
      {isLoading ? <span className="animate-spin text-xl">◌</span> : children}
    </button>
  );
};

// --- INPUT ---
interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
}

export const Input: React.FC<InputProps> = ({ label, id, className = '', type, ...props }) => {
  const [showPassword, setShowPassword] = React.useState(false);
  const isPassword = type === 'password';
  const inputType = isPassword ? (showPassword ? 'text' : 'password') : type;

  return (
    <div className={`flex flex-col gap-2 mb-4 ${className}`}>
      {label && <label htmlFor={id} className="text-base font-medium text-gray-400">{label}</label>}
      <div className="relative">
        <input
          id={id}
          type={inputType}
          className={`w-full px-4 py-3 bg-black/40 border border-white/10 rounded-lg text-gray-100 text-base transition-all focus:outline-none focus:border-accent-cyan focus:ring-2 focus:ring-accent-cyan/10 placeholder-gray-600 ${isPassword ? 'pr-11' : ''}`}
          {...props}
        />
        {isPassword && (
          <button
            type="button"
            onClick={() => setShowPassword(v => !v)}
            className="absolute inset-y-0 right-0 flex items-center px-3 text-gray-500 hover:text-gray-200 transition-colors"
            tabIndex={-1}
            aria-label={showPassword ? 'Hide password' : 'Show password'}
          >
            {showPassword ? (
              // Eye-off icon
              <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94"/>
                <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19"/>
                <line x1="1" y1="1" x2="23" y2="23"/>
              </svg>
            ) : (
              // Eye icon
              <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/>
                <circle cx="12" cy="12" r="3"/>
              </svg>
            )}
          </button>
        )}
      </div>
    </div>
  );
};


// --- SELECT ---
interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  options: { value: string; label: string }[];
}

export const Select: React.FC<SelectProps> = ({ label, id, options, className = '', ...props }) => {
  return (
    <div className={`flex flex-col gap-2 mb-4 ${className}`}>
      {label && <label htmlFor={id} className="text-base font-medium text-gray-400">{label}</label>}
      <select
        id={id}
        className="w-full px-4 py-3 bg-black/40 border border-white/10 rounded-lg text-gray-100 text-base transition-all focus:outline-none focus:border-accent-cyan focus:ring-2 focus:ring-accent-cyan/10"
        {...props}
      >
        {options.map((opt) => (
          <option key={opt.value} value={opt.value} className="bg-[#141419] text-white">
            {opt.label}
          </option>
        ))}
      </select>
    </div>
  );
};

// --- STATUS BADGE ---
export const StatusBadge: React.FC<{ status: string }> = ({ status }) => {
  const text = status.toUpperCase();
  let colorClass = "bg-accent-cyan/10 text-accent-cyan border-accent-cyan/20"; // Default INFO

  if (['APPROVED', 'AWARDED', 'COMPLETED', 'DISBURSED', 'CONFIRMED'].includes(text)) {
    colorClass = "bg-accent-green/10 text-accent-green border-accent-green/20"; // SUCCESS
  } else if (['EVALUATION', 'POST_QUALIFICATION', 'BIDDING_OPEN'].includes(text)) {
    colorClass = "bg-accent-purple/10 text-purple-400 border-accent-purple/20"; // PURPLE
  } else if (['PROPOSED', 'PLANNING', 'REQUESTED'].includes(text)) {
    colorClass = "bg-accent-warning/10 text-accent-warning border-accent-warning/20"; // WARNING
  } else if (['DELETED', 'REJECTED', 'FAILED'].includes(text)) {
    colorClass = "bg-red-500/10 text-red-400 border-red-500/20"; // DANGER
  }

  return (
    <span className={`inline-flex px-3 py-1 rounded-full text-xs font-semibold uppercase tracking-wider border ${colorClass}`}>
      {status.replace(/_/g, ' ')}
    </span>
  );
};

// --- MODAL ---
interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
}

export const Modal: React.FC<ModalProps> = ({ isOpen, onClose, title, children }) => {
  if (!isOpen) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />
      <div className="relative bg-[#141419] border border-white/10 shadow-2xl rounded-2xl w-full max-w-2xl max-h-[90vh] overflow-hidden flex flex-col animate-scale-in">
        <div className="flex justify-between items-center p-6 border-b border-white/10 shrink-0 bg-black/40">
          <h2 className="text-xl font-bold font-outfit text-white">{title}</h2>
          <button onClick={onClose} className="text-gray-400 hover:text-white transition-colors">
            ✕
          </button>
        </div>
        <div className="p-6 overflow-y-auto">
          {children}
        </div>
      </div>
    </div>
  );
};
