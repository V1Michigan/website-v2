import { useState } from 'react';

export function Submission({ entry }) {
  return (
    <div className="entry-details">
      {entry.project_name && <h3>{entry.project_name}</h3>}
      <p>{entry.description}</p>
      {!entry.project_name && entry.project_url && (
        <a href={entry.project_url} target="_blank" rel="noopener noreferrer">Open project ↗</a>
      )}
    </div>
  );
}

export function SubmissionForm({ run, submit, entry, onDone }) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  async function save(event) {
    event.preventDefault();
    if (pending) return;
    const values = new FormData(event.currentTarget);
    const name = values.get('project_name').trim();
    const description = values.get('description').trim();
    if (!name) return setError('Enter a project name.');
    if (!description) return setError('Add a short description.');
    if (!values.has('posted_in_building')) return setError('Confirm that you posted in #building.');
    setPending(true);
    setError('');
    try {
      await submit({ run, project_name: name, description, posted_in_building: true });
      onDone();
    } catch (cause) {
      setError(cause.message);
    } finally {
      setPending(false);
    }
  }
  return (
    <form className="ship-form" onSubmit={save}>
      <label>Project name
        <input required name="project_name" defaultValue={entry?.project_name} maxLength={120} />
      </label>
      <label>What did you build?
        <textarea required name="description" defaultValue={entry?.description} maxLength={280} rows={2} />
      </label>
      <fieldset>
        <legend>Did you post in <a href="https://v1michigan.com/slack?utm_source=website" target="_blank" rel="noopener noreferrer">#building</a>?</legend>
        <label className="building-check">
          <input type="checkbox" required name="posted_in_building" defaultChecked={entry?.posted_in_building === true} />
          Yes
        </label>
      </fieldset>
      {error && <p role="alert">{error}</p>}
      <button className="btn btn-go" disabled={pending}>{pending ? 'Saving…' : entry ? 'Resubmit project' : 'Submit project'}</button>
      {entry && <button type="button" className="link-btn" disabled={pending} onClick={onDone}>Cancel</button>}
    </form>
  );
}
