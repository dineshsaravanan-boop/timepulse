import React from 'react';
import { Minus, Square, X } from 'lucide-react';

export default function WindowControls() {
  const handleMinimize = () => window.electron.window.minimize();
  const handleMaximize = () => window.electron.window.maximize();
  const handleClose = () => window.electron.window.close();

  return (
    <div className="title-bar">
      <div className="window-control-btn" onClick={handleMinimize}>
        <Minus size={16} />
      </div>
      <div className="window-control-btn" onClick={handleMaximize}>
        <Square size={12} />
      </div>
      <div className="window-control-btn close" onClick={handleClose}>
        <X size={16} />
      </div>
    </div>
  );
}
