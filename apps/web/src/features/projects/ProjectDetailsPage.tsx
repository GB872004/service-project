import { FormEvent, useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '../../auth/AuthContext';
import { Project, ProjectStatus, projectsApi } from './api';

const ALLOWED_TRANSITIONS: Record<ProjectStatus, ProjectStatus[]> = {
  draft: ['active', 'cancelled'],
  active: ['completed', 'cancelled'],
  completed: [],
  cancelled: [],
};

export function ProjectDetailsPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();

  const [project, setProject] = useState<Project | null>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [loading, setLoading] = useState(true);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [budget, setBudget] = useState('');
  const [deadline, setDeadline] = useState('');
  const [status, setStatus] = useState<ProjectStatus>('draft');
  const [freelancerId, setFreelancerId] = useState('');
  const [saving, setSaving] = useState(false);

  const load = useCallback(() => {
    if (!id) return;
    setLoading(true);
    projectsApi
      .get(id)
      .then((p) => {
        setProject(p);
        setTitle(p.title);
        setDescription(p.description);
        setBudget(String(p.budget));
        setDeadline(p.deadline ? p.deadline.slice(0, 10) : '');
        setStatus(p.status);
        setFreelancerId(p.freelancerId ?? '');
        setError('');
      })
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, [id]);

  useEffect(load, [load]);

  if (loading) return <p className="muted">Loading project...</p>;
  if (!project) {
    return (
      <section>
        <p role="alert" className="error">
          {error || 'Project not found'}
        </p>
        <Link to="/projects">Back to projects</Link>
      </section>
    );
  }

  const isOwner = user?.userId === project.clientId || user?.role === 'admin';
  const nextStatuses = ALLOWED_TRANSITIONS[project.status];
  const isClosed = project.status === 'completed' || project.status === 'cancelled';

  const handleUpdate = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    setNotice('');
    try {
      const updated = await projectsApi.update(project.id, {
        title,
        description,
        budget: Number(budget),
        deadline: deadline ? new Date(deadline).toISOString() : undefined,
        status: status !== project.status ? status : undefined,
      });
      setProject(updated);
      setNotice('Project updated.');
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const handleAssign = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    setNotice('');
    try {
      const updated = await projectsApi.assignFreelancer(project.id, freelancerId.trim());
      setProject(updated);
      setStatus(updated.status);
      setNotice('Freelancer assigned.');
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!window.confirm('Delete this project?')) return;
    setSaving(true);
    setError('');
    try {
      await projectsApi.remove(project.id);
      navigate('/projects');
    } catch (err) {
      setError((err as Error).message);
      setSaving(false);
    }
  };

  return (
    <section>
      <p>
        <Link to="/projects">← Back to projects</Link>
      </p>

      <div className="project-header">
        <h1>{project.title}</h1>
        <span className={`status-badge status-${project.status}`}>{project.status}</span>
      </div>

      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      {notice && <p className="muted">{notice}</p>}

      <div className="card">
        <p>{project.description || <span className="muted">No description provided.</span>}</p>
        <div className="project-meta">
          <span>Budget: ${project.budget.toLocaleString()}</span>
          <span>Deadline: {project.deadline ? new Date(project.deadline).toLocaleDateString() : 'None'}</span>
          <span>Client ID: {project.clientId}</span>
          <span>Freelancer ID: {project.freelancerId ?? 'Unassigned'}</span>
        </div>
      </div>

      {isOwner && (
        <>
          <div className="card">
            <h2>Assign Freelancer</h2>
            <form onSubmit={handleAssign}>
              <label>
                Freelancer User ID (UUID)
                <input
                  required
                  placeholder="22222222-2222-4222-8222-222222222222"
                  value={freelancerId}
                  onChange={(e) => setFreelancerId(e.target.value)}
                  disabled={isClosed}
                />
              </label>
              <button type="submit" disabled={saving || isClosed}>
                {isClosed ? 'Project is closed' : 'Assign Freelancer'}
              </button>
            </form>
          </div>

          <div className="card">
            <h2>Edit Project</h2>
            <form onSubmit={handleUpdate}>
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
                  Deadline
                  <input type="date" value={deadline} onChange={(e) => setDeadline(e.target.value)} />
                </label>
                <label>
                  Status
                  <select value={status} onChange={(e) => setStatus(e.target.value as ProjectStatus)}>
                    <option value={project.status}>{project.status} (current)</option>
                    {nextStatuses.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              <div className="toolbar">
                <button type="submit" disabled={saving}>
                  Save Changes
                </button>
                <button type="button" className="danger" disabled={saving} onClick={handleDelete}>
                  Delete Project
                </button>
              </div>
            </form>
          </div>
        </>
      )}
    </section>
  );
}
