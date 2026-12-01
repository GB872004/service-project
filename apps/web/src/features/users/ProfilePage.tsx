import { FormEvent, KeyboardEvent, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../auth/AuthContext';
import { IconCheck, IconExternal, IconEye, IconEyeOff, IconPlus, IconX } from '../../ui/Icons';
import { useToast } from '../../ui/Toast';
import { authApi } from '../auth/api';
import { UserProfile, usersApi } from './api';
import { Avatar } from './Avatar';

const SUGGESTED_SKILLS = [
  'React',
  'TypeScript',
  'NestJS',
  'Node.js',
  'PostgreSQL',
  'UI/UX Design',
  'Figma',
  'Python',
];

export function ProfilePage() {
  const { login } = useAuth();
  const { notify } = useToast();
  const [tab, setTab] = useState<'profile' | 'password'>('profile');
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [name, setName] = useState('');
  const [bio, setBio] = useState('');
  const [skills, setSkills] = useState<string[]>([]);
  const [skillDraft, setSkillDraft] = useState('');
  const [hourlyRate, setHourlyRate] = useState('');
  const [avatarUrl, setAvatarUrl] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  // Password change state
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [changingPw, setChangingPw] = useState(false);
  const [pwError, setPwError] = useState('');

  useEffect(() => {
    usersApi
      .getMe()
      .then((u) => {
        setProfile(u);
        setName(u.name);
        setBio(u.bio ?? '');
        setSkills(u.skills ?? []);
        setHourlyRate(u.hourlyRate != null ? String(u.hourlyRate) : '');
        setAvatarUrl(u.avatarUrl ?? '');
      })
      .catch((e: Error) => setError(e.message))
      .finally(() => setLoading(false));
  }, []);

  const addSkill = (raw: string) => {
    const clean = raw.trim().replace(/,+$/, '');
    if (!clean || skills.includes(clean) || skills.length >= 30) return;
    setSkills((prev) => [...prev, clean]);
    setSkillDraft('');
  };

  const onSkillKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault();
      addSkill(skillDraft);
    }
  };

  const removeSkill = (target: string) => {
    setSkills((prev) => prev.filter((s) => s !== target));
  };

  const submitProfile = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      const pending = skillDraft.trim().replace(/,+$/, '');
      const nextSkills =
        pending && !skills.includes(pending) ? [...skills, pending] : skills;
      const parsedRate = hourlyRate.trim() ? Number(hourlyRate.trim()) : null;
      const updated = await usersApi.updateMe({
        name: name.trim(),
        bio: bio.trim() || null,
        skills: nextSkills,
        hourlyRate: parsedRate,
        avatarUrl: avatarUrl.trim() || null,
      });
      setProfile(updated);
      setSkills(updated.skills ?? []);
      setSkillDraft('');
      notify('Your profile has been saved');
    } catch (err) {
      const msg = (err as Error).message;
      setError(msg);
      notify(msg, 'error');
    } finally {
      setSaving(false);
    }
  };

  const submitPassword = async (e: FormEvent) => {
    e.preventDefault();
    setPwError('');
    if (newPassword.length < 8) {
      setPwError('New password must be at least 8 characters.');
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setPwError('New passwords do not match.');
      return;
    }
    setChangingPw(true);
    try {
      const res = await authApi.changePassword({ currentPassword, newPassword });
      login(res.accessToken, res.refreshToken);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmNewPassword('');
      notify('Your password has been updated');
    } catch (err) {
      const msg = (err as Error).message;
      setPwError(msg);
      notify(msg, 'error');
    } finally {
      setChangingPw(false);
    }
  };

  if (loading) return <p className="muted">Loading profile...</p>;

  const availableSuggestions = SUGGESTED_SKILLS.filter((s) => !skills.includes(s));

  return (
    <section style={{ maxWidth: 780, margin: '0 auto' }}>
      <div className="page-header">
        <div>
          <h1>My Profile</h1>
          <p className="muted">Update your personal info, skills, and account password.</p>
        </div>
        {profile && (
          <Link to={`/users/${profile.id}`}>
            <button type="button" className="btn-sm">
              View Public Profile <IconExternal size={14} />
            </button>
          </Link>
        )}
      </div>

      {profile && (
        <div className="card" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 16 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
            <Avatar name={name || profile.name} avatarUrl={avatarUrl || profile.avatarUrl} />
            <div>
              <h2 style={{ fontSize: '1.3rem', marginBottom: 2 }}>{profile.name}</h2>
              <div className="muted">{profile.email}</div>
            </div>
          </div>
          <div className="badges">
            <span className={`pill pill-role-${profile.role}`}>{profile.role}</span>
            <span className={`pill pill-${profile.status}`}>{profile.status}</span>
            {profile.hourlyRate != null && (
              <span className="pill" style={{ color: 'var(--text)', fontWeight: 600 }}>
                ${profile.hourlyRate} / hr
              </span>
            )}
          </div>
        </div>
      )}

      <div className="tab-bar" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'profile'}
          className={`tab-item ${tab === 'profile' ? 'active' : ''}`}
          onClick={() => setTab('profile')}
        >
          Profile Details
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'password'}
          className={`tab-item ${tab === 'password' ? 'active' : ''}`}
          onClick={() => setTab('password')}
        >
          Password & Security
        </button>
      </div>

      {tab === 'profile' ? (
        <div className="card">
          <form onSubmit={submitProfile}>
            <label>
              Full name
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                minLength={2}
                maxLength={100}
              />
            </label>

            <label>
              About you
              <textarea
                rows={4}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                maxLength={1000}
                placeholder="Write a short introduction about your work or experience..."
              />
            </label>

            <label>
              <div>
                Skills <span className="label-hint">(press Enter to add, or pick below)</span>
              </div>
              <div style={{ display: 'flex', gap: 8 }}>
                <input
                  type="text"
                  value={skillDraft}
                  onChange={(e) => setSkillDraft(e.target.value)}
                  onKeyDown={onSkillKeyDown}
                  placeholder="Type a skill..."
                />
                <button type="button" onClick={() => addSkill(skillDraft)}>
                  <IconPlus size={15} /> Add
                </button>
              </div>

              {skills.length > 0 && (
                <div className="badges" style={{ marginTop: 8 }}>
                  {skills.map((s) => (
                    <span key={s} className="skill-chip">
                      {s}
                      <button
                        type="button"
                        onClick={() => removeSkill(s)}
                        aria-label={`Remove ${s}`}
                      >
                        <IconX size={13} />
                      </button>
                    </span>
                  ))}
                </div>
              )}

              {availableSuggestions.length > 0 && (
                <div className="badges" style={{ marginTop: 8 }}>
                  {availableSuggestions.slice(0, 6).map((s) => (
                    <button
                      key={s}
                      type="button"
                      className="suggestion-chip"
                      onClick={() => addSkill(s)}
                    >
                      + {s}
                    </button>
                  ))}
                </div>
              )}
            </label>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.6fr', gap: 14 }}>
              <label>
                Hourly rate ($ USD)
                <input
                  type="number"
                  min={1}
                  max={100000}
                  step={1}
                  value={hourlyRate}
                  onChange={(e) => setHourlyRate(e.target.value)}
                  placeholder="Optional (e.g. 45)"
                />
              </label>

              <label>
                Profile photo URL
                <input
                  type="url"
                  value={avatarUrl}
                  onChange={(e) => setAvatarUrl(e.target.value)}
                  placeholder="https://example.com/photo.jpg (optional)"
                />
              </label>
            </div>

            {error && <p role="alert" className="error">{error}</p>}

            <div style={{ paddingTop: 6 }}>
              <button type="submit" className="btn-primary" disabled={saving}>
                <IconCheck size={16} />
                {saving ? 'Saving...' : 'Save changes'}
              </button>
            </div>
          </form>
        </div>
      ) : (
        <div className="card">
          <h2 style={{ marginBottom: 4 }}>Change Password</h2>
          <p className="muted" style={{ marginTop: 0, marginBottom: 20 }}>
            Choose a strong password of at least 8 characters.
          </p>

          <form onSubmit={submitPassword}>
            <label>
              Current password
              <div className="input-group">
                <input
                  type={showPw ? 'text' : 'password'}
                  style={{ paddingRight: 44 }}
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  required
                  autoComplete="current-password"
                />
                <button
                  type="button"
                  className="input-action"
                  onClick={() => setShowPw((v) => !v)}
                  aria-label={showPw ? 'Hide passwords' : 'Show passwords'}
                >
                  {showPw ? <IconEyeOff size={16} /> : <IconEye size={16} />}
                </button>
              </div>
            </label>

            <label>
              New password
              <input
                type={showPw ? 'text' : 'password'}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                required
                minLength={8}
                autoComplete="new-password"
                placeholder="At least 8 characters"
              />
            </label>

            <label>
              Confirm new password
              <input
                type={showPw ? 'text' : 'password'}
                value={confirmNewPassword}
                onChange={(e) => setConfirmNewPassword(e.target.value)}
                required
                minLength={8}
                autoComplete="new-password"
              />
            </label>

            {pwError && <p role="alert" className="error">{pwError}</p>}

            <div style={{ paddingTop: 6 }}>
              <button type="submit" className="btn-primary" disabled={changingPw}>
                {changingPw ? 'Updating...' : 'Update password'}
              </button>
            </div>
          </form>
        </div>
      )}
    </section>
  );
}
