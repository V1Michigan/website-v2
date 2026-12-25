import { useEffect, useState } from 'react';
import { RUNS } from '../data.js';
import { drawTree, FORMATS } from '../share-picture.js';
import { useSharedTree } from '../use-shared-tree.js';
import Popup from './popup.jsx';

export default function ShareTree({ gifts, userId, onClose }) {
  const { shared, save, remove } = useSharedTree(userId);
  const [format, setFormat] = useState('story');
  const [typed, setTyped] = useState(null);
  const [picture, setPicture] = useState(null);
  const [status, setStatus] = useState('');
  const [pending, setPending] = useState(false);
  const name = typed ?? shared?.name ?? '';

  // Drawn ahead of time: browsers only open the share sheet straight from a tap.
  useEffect(() => {
    let current = true;
    const timer = setTimeout(() => {
      drawTree({ gifts, name: name.trim(), format }).then(
        (file) => { if (current) setPicture({ file, url: URL.createObjectURL(file) }); },
        () => { if (current) setStatus('Couldn’t draw your tree. Close this and try again.'); },
      );
    }, 150);
    return () => { current = false; clearTimeout(timer); };
  }, [gifts, name, format]);
  useEffect(() => () => { if (picture) URL.revokeObjectURL(picture.url); }, [picture]);

  // Runs an action, then says how it went. Closing the share sheet isn't a failure.
  async function attempt(action, done, failed) {
    setStatus('');
    setPending(true);
    try {
      await action();
      setStatus(done);
    } catch (cause) {
      if (cause.name !== 'AbortError') setStatus(failed);
    } finally {
      setPending(false);
    }
  }

  const canShare = picture && navigator.canShare?.({ files: [picture.file] });
  const canCopy = typeof ClipboardItem !== 'undefined' && navigator.clipboard?.write;
  // Sites remember a link's preview, so the address changes as the tree fills up.
  const link = shared && `${window.location.origin}/shipmas/tree/${shared.share_id}?n=${gifts.length}`;
  const text = `My Shipmas tree: ${gifts.length} of ${RUNS.length} shipped.`;

  return (
    <Popup title="Share your tree" onClose={onClose}>
      <div className="share-tree">
        <div className="share-picture" data-format={format}>
          {picture && <img src={picture.url} alt="Your tree, ready to share" />}
        </div>
        <div className="share-options">
          <div className="share-formats" role="group" aria-label="Picture shape">
            {Object.entries(FORMATS).map(([key, { label }]) => (
              <button key={key} type="button" aria-pressed={format === key} onClick={() => setFormat(key)}>{label}</button>
            ))}
          </div>
          <label>Your name (optional)
            <input value={name} maxLength={20} autoComplete="given-name" onChange={(event) => setTyped(event.target.value)}
              onBlur={() => { if (shared && name.trim() !== shared.name) attempt(() => save(name.trim()), 'Name updated on your link.', 'Couldn’t update the name on your link.'); }} />
          </label>
          {canShare && (
            <button type="button" className="btn btn-go" onClick={() => attempt(() => navigator.share({ files: [picture.file] }), '', 'Couldn’t open sharing. Save the picture instead.')}>Share picture</button>
          )}
          <a className={`btn ${canShare ? 'btn-line' : 'btn-go'}`} href={picture?.url} download="shipmas-tree.png">Save picture</a>
          {canCopy && (
            <button type="button" className="btn btn-line" disabled={!picture}
              onClick={() => attempt(() => navigator.clipboard.write([new ClipboardItem({ 'image/png': picture.file })]), 'Picture copied.', 'Couldn’t copy. Save the picture instead.')}>Copy picture</button>
          )}
        </div>
      </div>
      <div className="px-rule" aria-hidden="true" />
      {link ? (
        <div className="share-link">
          <h3>Your public link</h3>
          <input readOnly value={link} aria-label="Link to your tree" onFocus={(event) => event.target.select()} />
          <div className="dialog-actions">
            <button type="button" className="btn btn-line btn-sm" onClick={() => attempt(() => navigator.clipboard.writeText(link), 'Link copied.', 'Couldn’t copy. Select the link above instead.')}>Copy link</button>
            <a className="btn btn-line btn-sm" target="_blank" rel="noopener noreferrer"
              href={`https://x.com/intent/post?${new URLSearchParams({ text, url: link })}`}>Post on X</a>
            <a className="btn btn-line btn-sm" target="_blank" rel="noopener noreferrer"
              href={`https://www.linkedin.com/sharing/share-offsite/?${new URLSearchParams({ url: link })}`}>LinkedIn</a>
          </div>
          <button type="button" className="link-btn" disabled={pending} onClick={() => attempt(remove, 'Link turned off.', 'Couldn’t turn off the link. Please try again.')}>Turn off link</button>
        </div>
      ) : shared === null && (
        <div className="share-link">
          <p>Or make a link. Anyone who has it can see your tree, the name above and your project names.</p>
          <button type="button" className="btn btn-line" disabled={pending} onClick={() => attempt(() => save(name.trim()), '', 'Couldn’t create a link. Please try again.')}>Create public link</button>
        </div>
      )}
      <p role="status">{status}</p>
    </Popup>
  );
}
