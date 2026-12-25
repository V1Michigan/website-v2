import { useEffect, useRef } from 'react';
import PixelIcon from '../pixel/pixel-icon.jsx';

export default function Popup({ title, onClose, children }) {
  const ref = useRef(null);
  useEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  return (
    <dialog ref={ref} className="ship-popup" aria-label={title} onCancel={onClose}
      onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <div className="dialog f-dialog">
        <div className="popup-heading">
          <h2>{title}</h2>
          <button type="button" className="icon-btn" aria-label="Close" onClick={onClose}>
            <PixelIcon name="close" />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
