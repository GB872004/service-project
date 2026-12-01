import { Avatar } from '../users/Avatar';
import { IconCheck, IconLayers } from '../../ui/Icons';

export function AuthShowcaseAside() {
  return (
    <aside className="auth-aside" aria-hidden="true">
      <div className="brand-link">
        <span className="brand-logo">
          <IconLayers size={18} />
        </span>
        <span className="brand-name">MilestoneFlow</span>
      </div>

      <div className="auth-hero">
        <h2>Work together with clear milestones and simple approvals.</h2>
        <p>
          Break projects into manageable deliverables, review work transparently, and keep every
          project moving smoothly from start to payout.
        </p>

        <div className="showcase-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, marginBottom: 14 }}>
            <div>
              <span style={{ fontSize: '0.75rem', fontWeight: 600, color: '#2563eb' }}>
                Milestone 2 of 3
              </span>
              <h3 style={{ fontSize: '1.02rem', margin: '2px 0 0' }}>
                Mobile Storefront — UI Prototype
              </h3>
            </div>
            <span className="pill pill-active">Approved</span>
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: 12, borderTop: '1px solid var(--border)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <Avatar name="Mariam Khaled" size="sm" />
              <div>
                <div style={{ fontSize: '0.84rem', fontWeight: 600 }}>Mariam Khaled</div>
                <div className="muted" style={{ fontSize: '0.75rem' }}>Product Designer</div>
              </div>
            </div>
            <strong style={{ fontSize: '1.05rem' }}>$400</strong>
          </div>
        </div>

        <ul className="feature-list">
          <li>
            <span className="feature-check"><IconCheck size={13} /></span>
            <span>Organize project budgets into clear milestones</span>
          </li>
          <li>
            <span className="feature-check"><IconCheck size={13} /></span>
            <span>Submit deliverables and review feedback in one place</span>
          </li>
          <li>
            <span className="feature-check"><IconCheck size={13} /></span>
            <span>Instant notifications when milestones are approved</span>
          </li>
        </ul>
      </div>

      <div className="muted" style={{ fontSize: '0.82rem' }}>
        Freelance Milestone & Approval Portal
      </div>
    </aside>
  );
}
