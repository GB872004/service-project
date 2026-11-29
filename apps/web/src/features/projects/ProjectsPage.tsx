import { FormEvent, useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { PageMeta } from '../../api/client';
import { useAuth } from '../../auth/AuthContext';
import { Project, ProjectStatus, projectsApi } from './api';

const STATUSES: ProjectStatus[] = ['draft', 'active', 'completed', 'cancelled'];

export function ProjectsPage() {
  const { user } = useAuth();
  const canCreate = user?.role === 'client' || user?.role === 'admin';

  const [items, setItems] = useState<Project[]>([]);
  const [meta, setMeta] = useState<PageMeta | undefined>();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<ProjectStatus | ''>('');
  const [mine, setMine] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [budget, setBudget] = useState('');
  const [deadline, setDeadline] = useState('');
  const [creating, setCreating] = useState(false);

  const load = useCallback(() => {
    setLoading(true);
    projectsApi
      .list({ page, limit: 10, search, status, mine })
      .then((r) => {
        setItems(r.data);
        setMeta(r.meta);
        setError('');
      })
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, [page, search, status, mine]);

  useEffect(load, [load]);

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    setCreating(true);
    setError('');
    try {
      await projectsApi.create({
        title,
        description: description || undefined,
        budget: Number(budget),
        deadline: deadline ? new Date(deadline).toISOString() : undefined,
      });
      setTitle('');
      setDescription('');
      setBudget('');
      setDeadline('');
      setPage(1);
      load();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setCreating(false);
    }
  };

  return (
    <section>
      <h1>Projects Dashboard</h1>

      <div className="toolbar">
        <input
          type="search"
          placeholder="Search projects..."
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(1);
          }}
        />
        <select
          aria-label="Filter by status"
          value={status}
          onChange={(e) => {
            setStatus(e.target.value as ProjectStatus | '');
            setPage(1);
          }}
        >
          <option value="">All statuses</option>
          {STATUSES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
        <label>
          <input
            type="checkbox"
            checked={mine}
            onChange={(e) => {
              setMine(e.target.checked);
              setPage(1);
            }}
          />{' '}
          My projects
        </label>
      </div>

      {canCreate && (
        <details className="card">
          <summary>
            <strong>+ Create New Project</strong>
          </summary>
          <form onSubmit={handleCreate}>
            <label>
              Title
              <input required value={title} onChange={(e) => setTitle(e.target.value)} maxLength={200} />
            </label>
            <label>
              Description
              <textarea rows={3} value={description} onChange={(e) => setDescription(e.target.value)} maxLength={5000} />
            </label>
            <div className="row">
              <label>
                Budget ($)
                <input
                  required
                  type="number"
                  min="0"
                  step="0.01"
                  value={budget}
                  onChange={(e) => setBudget(e.target.value)}
                />
              </label>
              <label>
                Deadline (optional)
                <input type="date" value={deadline} onChange={(e) => setDeadline(e.target.value)} />
              </label>
            </div>
            <button type="submit" disabled={creating}>
              {creating ? 'Creating...' : 'Create Project'}
            </button>
          </form>
        </details>
      )}

      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      {loading && <p className="muted">Loading projects...</p>}
      {!loading && items.length === 0 && !error && <p className="muted">No projects found.</p>}

      <ul className="project-list">
        {items.map((p) => (
          <li key={p.id} className="card">
            <div className="project-header">
              <Link to={`/projects/${p.id}`}>
                <strong>{p.title}</strong>
              </Link>
              <span className={`status-badge status-${p.status}`}>{p.status}</span>
            </div>
            {p.description && <p className="muted">{p.description}</p>}
            <div className="project-meta">
              <span>Budget: ${p.budget.toLocaleString()}</span>
              {p.deadline && <span>Deadline: {new Date(p.deadline).toLocaleDateString()}</span>}
              <span>Freelancer: {p.freelancerId ? p.freelancerId.slice(0, 8) + '...' : 'Unassigned'}</span>
            </div>
          </li>
        ))}
      </ul>

      {meta && meta.totalPages > 1 && (
        <nav className="pager" aria-label="Pages">
          <button disabled={page <= 1} onClick={() => setPage(page - 1)}>
            Previous
          </button>
          <span>
            Page {meta.page} of {meta.totalPages}
          </span>
          <button disabled={page >= meta.totalPages} onClick={() => setPage(page + 1)}>
            Next
          </button>
        </nav>
      )}
    </section>
  );
}
