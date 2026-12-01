import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { PageMeta } from '../../api/client';
import { Role, useAuth } from '../../auth/AuthContext';
import {
  IconBriefcase,
  IconDownload,
  IconExternal,
  IconSearch,
  IconUsers,
  IconUserX,
  IconX,
  IconZap,
} from '../../ui/Icons';
import { useToast } from '../../ui/Toast';
import { AdminUserStats, PublicUserProfile, UserProfile, usersApi, UserStatus } from './api';
import { Avatar } from './Avatar';

const ROLES: Role[] = ['freelancer', 'client', 'admin'];

export function AdminUsersPage() {
  const { user: currentUser } = useAuth();
  const { notify } = useToast();
  const [stats, setStats] = useState<AdminUserStats | null>(null);
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [meta, setMeta] = useState<PageMeta | undefined>();
  const [page, setPage] = useState(1);
  const [roleFilter, setRoleFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [search, setSearch] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState('');

  // Profile preview drawer & polite suspend confirmation modal
  const [selectedUser, setSelectedUser] = useState<UserProfile | null>(null);
  const [selectedPublic, setSelectedPublic] = useState<PublicUserProfile | null>(null);
  const [confirmSuspendUser, setConfirmSuspendUser] = useState<UserProfile | null>(null);

  const load = useCallback(() => {
    usersApi
      .adminStats()
      .then(setStats)
      .catch(() => undefined);

    usersApi
      .adminList({ page, role: roleFilter || undefined, status: statusFilter || undefined, search })
      .then((res) => {
        if (res.meta && page > res.meta.totalPages) {
          setPage(res.meta.totalPages);
          return;
        }
        setUsers(res.data);
        setMeta(res.meta);
        setError('');
        setSelectedUser((prev) => (prev ? res.data.find((x) => x.id === prev.id) ?? prev : null));
      })
      .catch((e: Error) => setError(e.message));
  }, [page, roleFilter, statusFilter, search]);

  useEffect(load, [load]);

  useEffect(() => {
    if (!selectedUser) {
      setSelectedPublic(null);
      return;
    }
    usersApi
      .getById(selectedUser.id)
      .then(setSelectedPublic)
      .catch(() => setSelectedPublic(null));
  }, [selectedUser]);

  const changeRole = async (target: UserProfile, nextRole: Role) => {
    setBusyId(target.id);
    setError('');
    try {
      await usersApi.adminUpdateRole(target.id, nextRole);
      notify(`${target.name}'s role changed to ${nextRole}`);
      load();
    } catch (e) {
      const msg = (e as Error).message;
      setError(msg);
      notify(msg, 'error');
    } finally {
      setBusyId(null);
    }
  };

  const applyStatusChange = async (target: UserProfile, nextStatus: UserStatus) => {
    setBusyId(target.id);
    setConfirmSuspendUser(null);
    setError('');
    try {
      await usersApi.adminUpdateStatus(target.id, nextStatus);
      notify(
        nextStatus === 'suspended'
          ? `${target.name}'s account has been suspended`
          : `${target.name}'s account is active again`,
      );
      load();
    } catch (e) {
      const msg = (e as Error).message;
      setError(msg);
      notify(msg, 'error');
    } finally {
      setBusyId(null);
    }
  };

  const onStatusButtonClick = (target: UserProfile) => {
    if (target.status === 'active') {
      setConfirmSuspendUser(target);
    } else {
      applyStatusChange(target, 'active');
    }
  };

  const exportCsv = () => {
    const header = ['Name', 'Email', 'Role', 'Status', 'Joined'];
    const rows = users.map((u) =>
      [`"${u.name.replace(/"/g, '""')}"`, u.email, u.role, u.status, u.createdAt].join(','),
    );
    const blob = new Blob([[header.join(','), ...rows].join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `members-page-${page}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    notify('Member list exported to CSV');
  };

  return (
    <section>
      <div className="page-header">
        <div>
          <h1>Users & Permissions</h1>
          <p className="muted">
            View all platform members, update roles, and manage account access.
          </p>
        </div>
        <div className="header-actions">
          <button type="button" className="btn-sm" onClick={exportCsv} disabled={users.length === 0}>
            <IconDownload size={15} />
            Export CSV
          </button>
        </div>
      </div>

      {stats && (
        <div className="summary-grid" aria-label="Member summary">
          <button
            type="button"
            className={`summary-card ${!roleFilter && !statusFilter ? 'active-filter' : ''}`}
            onClick={() => { setRoleFilter(''); setStatusFilter(''); setPage(1); }}
          >
            <div>
              <span className="summary-label">All Members</span>
              <span className="summary-value">{stats.total}</span>
            </div>
            <span className="summary-icon" style={{ background: '#eff6ff', color: '#2563eb' }}>
              <IconUsers size={21} />
            </span>
          </button>

          <button
            type="button"
            className={`summary-card ${roleFilter === 'freelancer' ? 'active-filter' : ''}`}
            onClick={() => { setRoleFilter(roleFilter === 'freelancer' ? '' : 'freelancer'); setStatusFilter(''); setPage(1); }}
          >
            <div>
              <span className="summary-label">Freelancers</span>
              <span className="summary-value">{stats.byRole.freelancer}</span>
            </div>
            <span className="summary-icon" style={{ background: '#ecfdf5', color: '#059669' }}>
              <IconZap size={21} />
            </span>
          </button>

          <button
            type="button"
            className={`summary-card ${roleFilter === 'client' ? 'active-filter' : ''}`}
            onClick={() => { setRoleFilter(roleFilter === 'client' ? '' : 'client'); setStatusFilter(''); setPage(1); }}
          >
            <div>
              <span className="summary-label">Clients</span>
              <span className="summary-value">{stats.byRole.client}</span>
            </div>
            <span className="summary-icon" style={{ background: '#f0f9ff', color: '#0284c7' }}>
              <IconBriefcase size={21} />
            </span>
          </button>

          <button
            type="button"
            className={`summary-card ${statusFilter === 'suspended' ? 'active-filter' : ''}`}
            onClick={() => { setStatusFilter(statusFilter === 'suspended' ? '' : 'suspended'); setRoleFilter(''); setPage(1); }}
          >
            <div>
              <span className="summary-label">Suspended</span>
              <span className="summary-value">{stats.suspended}</span>
            </div>
            <span className="summary-icon" style={{ background: '#fef2f2', color: '#dc2626' }}>
              <IconUserX size={21} />
            </span>
          </button>
        </div>
      )}

      {error && <p role="alert" className="error" style={{ marginBottom: 16 }}>{error}</p>}

      <div className="directory-card">
        <div className="toolbar">
          <div className="search-box">
            <span className="search-icon">
              <IconSearch size={16} />
            </span>
            <input
              type="search"
              value={search}
              onChange={(e) => { setSearch(e.target.value); setPage(1); }}
              placeholder="Search by name or email..."
              aria-label="Search members"
            />
          </div>

          <div className="segment-group" role="group" aria-label="Filter by role">
            {[
              { value: '', label: 'All' },
              { value: 'freelancer', label: 'Freelancers' },
              { value: 'client', label: 'Clients' },
              { value: 'admin', label: 'Admins' },
            ].map((opt) => (
              <button
                key={opt.value || 'all'}
                type="button"
                className={`segment-btn ${roleFilter === opt.value ? 'active' : ''}`}
                onClick={() => { setRoleFilter(opt.value); setPage(1); }}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <select
            value={statusFilter}
            onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }}
            aria-label="Filter by status"
            style={{ width: 'auto', minWidth: 145 }}
          >
            <option value="">All statuses</option>
            <option value="active">Active</option>
            <option value="suspended">Suspended</option>
          </select>
        </div>

        {users.length === 0 && !error ? (
          <div style={{ textAlign: 'center', padding: '48px 20px' }}>
            <strong>No members found</strong>
            <p className="muted" style={{ margin: '6px 0 14px' }}>
              Try a different name or clear the active filters.
            </p>
            {(roleFilter || statusFilter || search) && (
              <button
                type="button"
                className="btn-sm"
                onClick={() => { setRoleFilter(''); setStatusFilter(''); setSearch(''); setPage(1); }}
              >
                Show all members
              </button>
            )}
          </div>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Member</th>
                  <th>Role</th>
                  <th>Status</th>
                  <th>Joined</th>
                  <th style={{ textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {users.map((u) => {
                  const isSelf = u.id === currentUser?.userId;
                  const disabled = busyId === u.id || isSelf;
                  return (
                    <tr key={u.id}>
                      <td>
                        <div className="user-cell">
                          <Avatar name={u.name} avatarUrl={u.avatarUrl} size="md" />
                          <div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                              <button
                                type="button"
                                onClick={() => setSelectedUser(u)}
                                style={{
                                  border: 'none',
                                  background: 'transparent',
                                  padding: 0,
                                  boxShadow: 'none',
                                  fontWeight: 600,
                                  fontSize: '0.93rem',
                                  color: 'var(--text)',
                                }}
                              >
                                {u.name}
                              </button>
                              {isSelf && (
                                <span className="pill" style={{ padding: '1px 8px', fontSize: '0.7rem' }}>
                                  You
                                </span>
                              )}
                            </div>
                            <div className="muted" style={{ fontSize: '0.82rem' }}>{u.email}</div>
                            {u.skills && u.skills.length > 0 && (
                              <div className="muted" style={{ fontSize: '0.76rem', marginTop: 2 }}>
                                {u.skills.slice(0, 3).join(' · ')}
                                {u.hourlyRate != null ? ` · $${u.hourlyRate}/hr` : ''}
                              </div>
                            )}
                          </div>
                        </div>
                      </td>
                      <td>
                        <select
                          value={u.role}
                          disabled={disabled}
                          aria-label={`Role for ${u.name}`}
                          onChange={(e) => changeRole(u, e.target.value as Role)}
                        >
                          {ROLES.map((r) => (
                            <option key={r} value={r}>
                              {r.charAt(0).toUpperCase() + r.slice(1)}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td>
                        <span className={`pill pill-${u.status}`}>{u.status}</span>
                      </td>
                      <td className="muted" style={{ fontSize: '0.85rem' }}>
                        {new Date(u.createdAt).toLocaleDateString(undefined, {
                          month: 'short',
                          day: 'numeric',
                          year: 'numeric',
                        })}
                      </td>
                      <td style={{ textAlign: 'right' }}>
                        <div className="row-actions">
                          <button
                            type="button"
                            className="btn-sm"
                            onClick={() => setSelectedUser(u)}
                          >
                            View
                          </button>
                          {!isSelf && (
                            <button
                              type="button"
                              disabled={disabled}
                              className={`btn-sm ${u.status === 'active' ? 'btn-danger' : 'btn-success-soft'}`}
                              onClick={() => onStatusButtonClick(u)}
                            >
                              {u.status === 'active' ? 'Suspend' : 'Activate'}
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {meta && (
          <nav className="pager" aria-label="Pages">
            <span>
              Showing <strong>{users.length}</strong> of <strong>{meta.total}</strong> members
            </span>
            {meta.totalPages > 1 && (
              <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                <button className="btn-sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>
                  Previous
                </button>
                <span>
                  Page <strong>{meta.page}</strong> of {meta.totalPages}
                </span>
                <button className="btn-sm" disabled={page >= meta.totalPages} onClick={() => setPage(page + 1)}>
                  Next
                </button>
              </div>
            )}
          </nav>
        )}
      </div>

      {/* Friendly Suspend Confirmation Modal */}
      {confirmSuspendUser && (
        <div className="modal-backdrop" onClick={() => setConfirmSuspendUser(null)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true">
            <h2 style={{ marginBottom: 8 }}>Suspend {confirmSuspendUser.name}?</h2>
            <p className="muted" style={{ margin: '0 0 20px' }}>
              They will be signed out immediately and won&apos;t be able to log in until you reactivate their account.
            </p>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
              <button type="button" onClick={() => setConfirmSuspendUser(null)}>
                Cancel
              </button>
              <button
                type="button"
                className="btn-danger"
                onClick={() => applyStatusChange(confirmSuspendUser, 'suspended')}
              >
                Yes, suspend account
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Clean Member Details Drawer */}
      {selectedUser && (
        <div className="drawer-backdrop" onClick={() => setSelectedUser(null)}>
          <aside
            className="drawer-panel"
            onClick={(e) => e.stopPropagation()}
            aria-label="Member details"
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h2 style={{ margin: 0 }}>Member Profile</h2>
              <button
                type="button"
                className="icon-btn"
                onClick={() => setSelectedUser(null)}
                aria-label="Close panel"
              >
                <IconX size={16} />
              </button>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
              <Avatar name={selectedUser.name} avatarUrl={selectedUser.avatarUrl} />
              <div>
                <h3 style={{ fontSize: '1.15rem', marginBottom: 2 }}>{selectedUser.name}</h3>
                <div className="muted" style={{ fontSize: '0.86rem' }}>{selectedUser.email}</div>
                <div className="badges" style={{ marginTop: 8 }}>
                  <span className={`pill pill-role-${selectedUser.role}`}>{selectedUser.role}</span>
                  <span className={`pill pill-${selectedUser.status}`}>{selectedUser.status}</span>
                  {selectedPublic?.hourlyRate != null && (
                    <span className="pill">${selectedPublic.hourlyRate}/hr</span>
                  )}
                </div>
              </div>
            </div>

            {selectedPublic?.bio ? (
              <div>
                <h3>About</h3>
                <p className="muted" style={{ margin: '6px 0 0' }}>{selectedPublic.bio}</p>
              </div>
            ) : (
              <p className="muted" style={{ margin: 0 }}>No bio added yet.</p>
            )}

            {selectedPublic && selectedPublic.skills.length > 0 && (
              <div>
                <h3>Skills</h3>
                <div className="badges" style={{ marginTop: 8 }}>
                  {selectedPublic.skills.map((s) => (
                    <span key={s} className="skill-chip">{s}</span>
                  ))}
                </div>
              </div>
            )}

            <div style={{ fontSize: '0.84rem', color: 'var(--text-muted)', paddingTop: 12, borderTop: '1px solid var(--border)' }}>
              Joined on {new Date(selectedUser.createdAt).toLocaleDateString(undefined, { month: 'long', day: 'numeric', year: 'numeric' })}
            </div>

            <div style={{ marginTop: 'auto', display: 'grid', gap: 10 }}>
              <Link to={`/users/${selectedUser.id}`} onClick={() => setSelectedUser(null)}>
                <button type="button" style={{ width: '100%' }}>
                  Open Full Profile Page <IconExternal size={14} />
                </button>
              </Link>
              {selectedUser.id !== currentUser?.userId && (
                <button
                  type="button"
                  disabled={busyId === selectedUser.id}
                  className={selectedUser.status === 'active' ? 'btn-danger' : 'btn-success-soft'}
                  onClick={() => onStatusButtonClick(selectedUser)}
                >
                  {selectedUser.status === 'active' ? 'Suspend Account' : 'Reactivate Account'}
                </button>
              )}
            </div>
          </aside>
        </div>
      )}
    </section>
  );
}
