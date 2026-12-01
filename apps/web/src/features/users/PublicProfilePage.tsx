import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { PublicUserProfile, usersApi } from './api';
import { Avatar } from './Avatar';

export function PublicProfilePage() {
  const { id } = useParams<{ id: string }>();
  const [profile, setProfile] = useState<PublicUserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!id) return;
    setLoading(true);
    usersApi
      .getById(id)
      .then((u) => {
        setProfile(u);
        setError('');
      })
      .catch((e: Error) => setError(e.message))
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) return <p className="muted">Loading profile...</p>;
  if (error) return <p role="alert" className="error">{error}</p>;
  if (!profile) return <p className="muted">User not found.</p>;

  return (
    <section style={{ maxWidth: 740, margin: '0 auto' }}>
      <div className="page-header">
        <div>
          <h1>Member Profile</h1>
        </div>
        <Link to="/projects">
          <button type="button" className="btn-sm">← Back</button>
        </Link>
      </div>

      <div className="card">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 16, paddingBottom: 20, borderBottom: '1px solid var(--border)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
            <Avatar name={profile.name} avatarUrl={profile.avatarUrl} />
            <div>
              <h2 style={{ fontSize: '1.4rem', marginBottom: 4 }}>{profile.name}</h2>
              <span className="muted">
                Joined {new Date(profile.createdAt).toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}
              </span>
            </div>
          </div>

          <div className="badges">
            <span className={`pill pill-role-${profile.role}`}>{profile.role}</span>
            <span className={`pill pill-${profile.status}`}>{profile.status}</span>
            {profile.hourlyRate != null && (
              <span className="pill" style={{ fontWeight: 600, color: 'var(--text)' }}>
                ${profile.hourlyRate} / hr
              </span>
            )}
          </div>
        </div>

        <div style={{ paddingTop: 20, display: 'grid', gap: 20 }}>
          <div>
            <h3>About</h3>
            <p style={{ color: 'var(--text-secondary)', margin: '6px 0 0' }}>
              {profile.bio || 'No bio added yet.'}
            </p>
          </div>

          {profile.skills.length > 0 && (
            <div>
              <h3>Skills</h3>
              <div className="badges" style={{ marginTop: 8 }}>
                {profile.skills.map((skill) => (
                  <span key={skill} className="skill-chip">{skill}</span>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
