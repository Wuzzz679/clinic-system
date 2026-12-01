import { useEffect, useState } from 'react';
import { api } from './api.js';

export default function DoctorDashboard({ user, onLogout }) {
  const [appointments, setAppointments] = useState([]);
  const [msg, setMsg] = useState({ type: '', text: '' });
  const [activeTab, setActiveTab] = useState('today'); // 'today' | 'all'

  const load = () => api.get('appointments.php').then((d) => setAppointments(d.appointments));

  useEffect(() => {
    load().catch((e) => setMsg({ type: 'error', text: e.message }));
  }, []);

  async function updateStatus(id, newStatus) {
    try {
      // Assuming your backend accepts a PUT request to update status
      const d = await api.put(`appointments.php?id=${id}`, { status: newStatus });
      setMsg({ type: 'ok', text: d.message });
      load(); // Refresh the list
    } catch (err) {
      setMsg({ type: 'error', text: err.message });
    }
  }

  async function logout() {
    await api.post('logout.php', {});
    onLogout();
  }

  const initials = user.full_name.split(' ').map(n => n[0]).join('').substring(0, 2).toUpperCase();
  const todayString = new Date().toISOString().split('T')[0];
  
  const todayAppointments = appointments.filter(a => a.appointment_date === todayString);

  return (
    <div className="app-layout">
      {/* SIDEBAR */}
      <aside className="sidebar">
        <div className="sidebar-brand">
          <div className="brand-icon">🩺</div>
          <div>
            {/* Removed the hardcoded "Dr." */}
            <h2>{user.full_name}</h2>
            <p>Doctor Portal</p>
          </div>
        </div>

        <nav className="sidebar-nav">
          <button className={activeTab === 'today' ? 'active' : ''} onClick={() => setActiveTab('today')}>
            <span>📅</span> Today's Schedule
          </button>
          <button className={activeTab === 'all' ? 'active' : ''} onClick={() => setActiveTab('all')}>
            <span>📋</span> All Appointments
          </button>
        </nav>

        <div className="sidebar-bottom">
          <div className="booking-hours">
            <p>🕒 Shift Hours</p>
            <p>8:00 AM to 5:00 PM</p>
          </div>
        </div>
      </aside>

      {/* MAIN CONTENT */}
      <main className="main-content">
        <header className="topbar">
          <div className="topbar-date">
            <span>📅</span> {new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}
          </div>
          <div className="topbar-user">
            <div className="avatar">{initials}</div>
            <span style={{ textTransform: 'capitalize' }}>{user.full_name.toLowerCase()}</span>
            <button className="link logout-btn" onClick={logout}>Log out</button>
          </div>
        </header>

        <div className="page-content">
          <div className="page-header">
            <div>
              {/* Removed the hardcoded "Dr." */}
              <h1>Welcome, {user.full_name}</h1>
              <p className="sub">Manage your patient visits.</p>
            </div>
          </div>

          {msg.text && <p className={`note ${msg.type}`} style={{ marginBottom: '1.5rem' }}>{msg.text}</p>}

          <div className="card no-pad">
            <h2 style={{ padding: '1.5rem 1.5rem 0 1.5rem' }}>
              {activeTab === 'today' ? "Today's Schedule" : "All Appointments"}
            </h2>

            {(activeTab === 'today' ? todayAppointments : appointments).length === 0 ? (
              <div className="empty-state">
                <div className="empty-icon">📅</div>
                <h4>No appointments found</h4>
                <p>You don't have any visits scheduled for this period.</p>
              </div>
            ) : (
              <div className="table-wrap">
                <table>
                  <thead><tr><th>Date & Time</th><th>Patient</th><th>Reason</th><th>Status</th><th>Actions</th></tr></thead>
                  <tbody>
                    {(activeTab === 'today' ? todayAppointments : appointments).map((a) => (
                      <tr key={a.id}>
                        <td>
                          <strong>{a.appointment_date}</strong><br />
                          <small>{a.appointment_time}</small>
                        </td>
                        <td>{a.patient_name || 'Patient'}</td>
                        <td>{a.reason}</td>
                        <td><span className={`badge ${(a.status || 'Scheduled').toLowerCase()}`}>{a.status || 'Scheduled'}</span></td>
                        <td className="row-actions">
                          {a.status === 'Scheduled' && (
                            <>
                              <button className="link" onClick={() => updateStatus(a.id, 'Completed')}>Mark Done</button>
                              <button className="link danger" onClick={() => updateStatus(a.id, 'Cancelled')}>Cancel</button>
                            </>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}