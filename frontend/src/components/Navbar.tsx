import React from 'react';


const Navbar: React.FC = () => {
  return (
    <nav className="bg-gradient-to-r from-blue-900 via-blue-800 to-blue-700 text-white px-0 py-3 shadow-lg w-full border-b border-blue-800">
      <div className="flex items-center justify-start pl-8 pr-4">
        <div className="flex items-center gap-4">
          {/* Logo dossier */}
          <div className="w-11 h-11 rounded-full bg-white flex items-center justify-center shadow-md">
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
              <rect x="3" y="7" width="18" height="12" rx="2" fill="#2563eb"/>
              <path d="M3 9V7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v2" fill="#3b82f6"/>
              <rect x="3" y="7" width="18" height="12" rx="2" stroke="#1e40af" strokeWidth="1.5"/>
            </svg>
          </div>
          <span className="text-2xl font-extrabold tracking-tight font-sans drop-shadow-sm hover:text-blue-200 transition-colors duration-200 cursor-pointer select-none flex items-center h-11">
            AOO Gouvernance
          </span>
        </div>
        {/* Espace pour d'autres éléments à droite si besoin */}
      </div>
    </nav>
  );
};

export default Navbar;
