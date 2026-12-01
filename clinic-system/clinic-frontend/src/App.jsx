import { useEffect, useState } from 'react';
import { api } from './api.js';
import DoctorDashboard from './DoctorDashboard.jsx';

export default function App() {
  const [user, setUser] = useState(undefined);

  useEffect(() => {
    api.get('me.php').then((d) => {
      setUser(d.user);
    }).catch(() => setUser(null));
  }, []);

  if (user === undefined) return <p className="center">Loading…</p>;

  if (!user) return <AuthPage onLogin={setUser} />;
  
  if (user.role === 'doctor') {
    return <DoctorDashboard user={user} onLogout={() => setUser(null)} />;
  }

  return <Dashboard user={user} onLogout={() => setUser(null)} />;
}

function AuthPage({ onLogin }) {
  const [mode, setMode] = useState('login');
  const [form, setForm] = useState({ full_name: '', email: '', password: '' });
  const [msg, setMsg] = useState({ type: '', text: '' });

  const change = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  async function submit(e) {
    e.preventDefault();
    setMsg({ type: '', text: '' });
    try {
      if (mode === 'register') {
        const roleElement = document.querySelector('select[name="role"]');
        const selectedRole = roleElement ? roleElement.value : 'patient';
        
        // Send the raw name - let PHP handle adding "Dr."
        const payload = { ...form, role: selectedRole };
        
        const d = await api.post('register.php', payload); 
        setMsg({ type: 'ok', text: d.message });
        setMode('login');
      } else {
        const d = await api.post('login.php', { email: form.email, password: form.password });
        onLogin(d.user);
      }
    } catch (err) {
      setMsg({ type: 'error', text: err.message });
    }
  }

  return (
    <main className="auth">
      <div className="auth-card">
        <div className="auth-brand">
          <div className="brand-icon">+</div>
        </div>
        <h1>Clinic Appointments</h1>
        <p className="sub">{mode === 'login' ? 'Log in to manage your visits.' : 'Create an account to book visits.'}</p>
        <form onSubmit={submit}>
          {mode === 'register' && (
            <>
              <label>Full name<input name="full_name" value={form.full_name} onChange={change} required /></label>
              <label>I am a...
                <select name="role" defaultValue="patient">
                  <option value="patient">Patient</option>
                  <option value="doctor">Doctor</option>
                </select>
              </label>
            </>
          )}
          <label>Email<input name="email" type="email" value={form.email} onChange={change} required /></label>
          <label>Password<input name="password" type="password" minLength={8} value={form.password} onChange={change} required /></label>
          {msg.text && <p className={`note ${msg.type}`}>{msg.text}</p>}
          <button className="primary full-width">{mode === 'login' ? 'Log in' : 'Create account'}</button>
        </form>
        <button className="link" onClick={() => { setMsg({ type: '', text: '' }); setMode(mode === 'login' ? 'register' : 'login'); }}>
          {mode === 'login' ? 'New here? Create an account' : 'Have an account? Log in'}
        </button>
      </div>
    </main>
  );
}

const EMPTY = { doctor_id: '', appointment_date: '', appointment_time: '', reason: '', status: 'Scheduled' };

function Dashboard({ user, onLogout }) {
  const [doctors, setDoctors] = useState([]);
  const [appointments, setAppointments] = useState([]);
  const [form, setForm] = useState(EMPTY);
  const [editingId, setEditingId] = useState(null);
  const [msg, setMsg] = useState({ type: '', text: '' });
  const [activeTab, setActiveTab] = useState('overview'); 

  const load = () => api.get('appointments.php').then((d) => setAppointments(d.appointments));

  useEffect(() => {
    api.get('doctors.php').then((d) => setDoctors(d.doctors));
    load().catch((e) => setMsg({ type: 'error', text: e.message }));
  }, []);

  const change = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  async function submit(e) {
    e.preventDefault();
    setMsg({ type: '', text: '' });
    try {
      const d = editingId
        ? await api.put(`appointments.php?id=${editingId}`, form)
        : await api.post('appointments.php', form);
      setMsg({ type: 'ok', text: d.message });
      setForm(EMPTY);
      setEditingId(null);
      load();
      setActiveTab('list');
    } catch (err) {
      setMsg({ type: 'error', text: err.message });
    }
  }

  function startEdit(a) {
    setEditingId(a.id);
    setForm({ doctor_id: a.doctor_id, appointment_date: a.appointment_date, appointment_time: a.appointment_time, reason: a.reason, status: a.status });
    setMsg({ type: '', text: '' });
    setActiveTab('book'); 
  }

  async function cancelAppointment(a) {
    if (!window.confirm('Cancel this appointment?')) return;
    try {
      const cancelForm = { ...a, status: 'Cancelled' };
      const d = await api.put(`appointments.php?id=${a.id}`, cancelForm);
      setMsg({ type: 'ok', text: d.message });
      load();
    } catch (err) {
      setMsg({ type: 'error', text: err.message });
    }
  }

  async function logout() {
    await api.post('logout.php', {});
    onLogout();
  }

  const total = appointments.length;
  const scheduled = appointments.filter(a => a.status === 'Scheduled').length;
  const completed = appointments.filter(a => a.status === 'Completed').length;
  const cancelled = appointments.filter(a => a.status === 'Cancelled').length;
  const initials = user.full_name.split(' ').map(n => n[0]).join('').substring(0, 2).toUpperCase();

  const upcoming = appointments
    .filter(a => a.status === 'Scheduled')
    .sort((a, b) => new Date(a.appointment_date) - new Date(b.appointment_date))[0];

  const recent = appointments
    .filter(a => a.status !== 'Scheduled')
    .slice(0, 3);

  // Helper function to prevent "Dr. Dr." display issues
  const cleanName = (name) => {
    if (!name) return '';
    // If it starts with "Dr. Dr.", clean it up
    return name.replace(/^(dr\.\s*)+/i, 'Dr. ');
  };

  return (
    <div className="app-layout">
      <aside className="sidebar">
        <div className="sidebar-brand">
          <div className="brand-icon">+</div>
          <div>
            <h2>Clinic</h2>
            <p>Appointments</p>
          </div>
        </div>

        <nav className="sidebar-nav">
          <button className={activeTab === 'overview' ? 'active' : ''} onClick={() => setActiveTab('overview')}>
            <span>⊞</span> Overview
          </button>
          <button className={activeTab === 'book' ? 'active' : ''} onClick={() => setActiveTab('book')}>
            <span>＋</span> Book appointment
          </button>
          <button className={activeTab === 'list' ? 'active' : ''} onClick={() => setActiveTab('list')}>
            <span>📅</span> Appointments
          </button>
          <button className={activeTab === 'doctors' ? 'active' : ''} onClick={() => setActiveTab('doctors')}>
            <span>🩺</span> Doctors
          </button>
        </nav>

        <div className="sidebar-bottom">
          <div className="booking-hours">
            <p>🕒 Booking hours</p>
            <p>8:00 AM to 5:00 PM</p>
          </div>
        </div>
      </aside>

      <main className="main-content">
        <header className="topbar">
          <div className="topbar-date">
            <span>📅</span> {new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}
          </div>
          <div className="topbar-user">
            <div className="avatar">{initials}</div>
            <span>{user.full_name.toLowerCase()}</span>
            <button className="link logout-btn" onClick={logout}>Log out</button>
          </div>
        </header>

        <div className="page-content">
          
          {activeTab === 'overview' && (
            <div className="tab-fade">
              <div className="page-header">
                <div>
                  <h1>Hello, {user.full_name}</h1>
                  <p className="sub">Here is a summary of your visits.</p>
                </div>
                <button className="primary" onClick={() => setActiveTab('book')}>+ Book appointment</button>
              </div>

              <div className="stats-grid">
                <div className="stat-card">
                  <div className="stat-icon total">📅</div>
                  <div>
                    <h3>{total}</h3>
                    <p>Total appointments</p>
                  </div>
                </div>
                <div className="stat-card">
                  <div className="stat-icon scheduled">🕒</div>
                  <div>
                    <h3>{scheduled}</h3>
                    <p>Scheduled</p>
                  </div>
                </div>
                <div className="stat-card">
                  <div className="stat-icon completed">✓</div>
                  <div>
                    <h3>{completed}</h3>
                    <p>Completed</p>
                  </div>
                </div>
                <div className="stat-card">
                  <div className="stat-icon cancelled">✕</div>
                  <div>
                    <h3>{cancelled}</h3>
                    <p>Cancelled</p>
                  </div>
                </div>
              </div>

              <div className="overview-grid">
                <div className="card">
                  <h2>Upcoming appointments</h2>
                  {upcoming ? (
                    <div className="upcoming-item">
                      <div className="upcoming-date">
                        <span className="month">{new Date(upcoming.appointment_date).toLocaleString('default', { month: 'short' })}</span>
                        <span className="day">{new Date(upcoming.appointment_date).getDate()}</span>
                      </div>
                      <div className="upcoming-details">
                        <h4>{cleanName(upcoming.doctor_name)}</h4>
                        <p>{upcoming.appointment_time} • {upcoming.reason}</p>
                      </div>
                      <span className="badge scheduled">Scheduled</span>
                    </div>
                  ) : (
                    <div className="empty-state">
                      <div className="empty-icon">📅</div>
                      <h4>Nothing scheduled</h4>
                      <p>Your next scheduled visit will show up here.</p>
                      <button className="primary outline" onClick={() => setActiveTab('book')}>Book a visit</button>
                    </div>
                  )}
                </div>

                <div className="card">
                  <h2>Recent activity</h2>
                  {recent.length > 0 ? (
                    <ul className="activity-list">
                      {recent.map(a => (
                        <li key={a.id} className="activity-item">
                          <div className={`activity-dot ${a.status.toLowerCase()}`} />
                          <div className="activity-details">
                            <p><strong>{a.status}</strong> - {cleanName(a.doctor_name)}</p>
                            <span>{a.appointment_date} at {a.appointment_time}</span>
                          </div>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <div className="empty-state">
                      <div className="empty-icon">〰️</div>
                      <h4>No activity yet</h4>
                      <p>Booked, completed and cancelled visits will appear here.</p>
                    </div>
                  )}
                </div>
              </div>

              <div className="card">
                <h2>Quick actions</h2>
                <div className="quick-actions">
                  <button className="action-card" onClick={() => setActiveTab('book')}>
                    <div className="action-icon">＋</div>
                    <div>
                      <h4>Book an appointment</h4>
                      <p>Pick a doctor, date and time</p>
                    </div>
                  </button>
                  <button className="action-card" onClick={() => setActiveTab('list')}>
                    <div className="action-icon">📅</div>
                    <div>
                      <h4>View appointments</h4>
                      <p>Search, edit or cancel visits</p>
                    </div>
                  </button>
                  <button className="action-card" onClick={() => setActiveTab('doctors')}>
                    <div className="action-icon">🩺</div>
                    <div>
                      <h4>Browse doctors</h4>
                      <p>See who is available</p>
                    </div>
                  </button>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'book' && (
            <div className="tab-fade">
              <div className="page-header">
                <h1>{editingId ? 'Reschedule appointment' : 'Book an appointment'}</h1>
              </div>
              <div className="card">
                <form onSubmit={submit} className="grid">
                  <label>Doctor
                    <select name="doctor_id" value={form.doctor_id} onChange={change} required>
                      <option value="">Choose a doctor</option>
                      {doctors.map((d) => <option key={d.id} value={d.id}>{cleanName(d.full_name)}</option>)}
                    </select>
                  </label>
                  <label>Date<input type="date" name="appointment_date" value={form.appointment_date} onChange={change} required /></label>
                  <label>Time<input type="time" name="appointment_time" value={form.appointment_time} onChange={change} min="08:00" max="17:00" required /></label>
                  <label>Reason for visit<input name="reason" value={form.reason} onChange={change} maxLength={255} required /></label>
                  
                  <div className="actions">
                    <button className="primary">{editingId ? 'Save changes' : 'Book appointment'}</button>
                    {editingId && (
                      <button type="button" className="link" onClick={() => { setEditingId(null); setForm(EMPTY); setActiveTab('list'); }}>
                        Cancel edit
                      </button>
                    )}
                  </div>
                </form>
                {msg.text && <p className={`note ${msg.type}`}>{msg.text}</p>}
              </div>
            </div>
          )}

          {activeTab === 'list' && (
            <div className="tab-fade">
              <div className="page-header">
                <h1>Your appointments</h1>
                <button className="primary" onClick={() => setActiveTab('book')}>+ Book appointment</button>
              </div>
              
              <div className="card no-pad">
                {msg.text && <p className={`note ${msg.type}`} style={{ margin: '1rem 1.5rem' }}>{msg.text}</p>}
                {appointments.length === 0 ? (
                  <div className="empty-state">
                    <div className="empty-icon">📅</div>
                    <h4>No appointments yet</h4>
                    <p>Book your first visit to get started.</p>
                  </div>
                ) : (
                  <div className="table-wrap">
                    <table>
                      <thead><tr><th>Date</th><th>Time</th><th>Doctor</th><th>Reason</th><th>Status</th><th></th></tr></thead>
                      <tbody>
                        {appointments.map((a) => (
                          <tr key={a.id}>
                            <td><strong>{a.appointment_date}</strong></td>
                            <td>{a.appointment_time}</td>
                            <td>{cleanName(a.doctor_name)}</td>
                            <td>{a.reason}</td>
                            <td><span className={`badge ${(a.status || 'Scheduled').toLowerCase()}`}>{a.status || 'Scheduled'}</span></td>
                            <td className="row-actions">
                              {a.status === 'Scheduled' ? (
                                <>
                                  <button className="link" onClick={() => startEdit(a)}>Reschedule</button>
                                  <button className="link danger" onClick={() => cancelAppointment(a)}>Cancel</button>
                                </>
                              ) : (
                                <span className="sub" style={{ fontSize: '0.85rem' }}>No actions</span>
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
          )}

          {activeTab === 'doctors' && (
            <div className="tab-fade">
              <div className="page-header">
                <h1>Our Doctors</h1>
              </div>
              <div className="card">
                <div className="quick-actions">
                  {doctors.map(d => (
                    <div key={d.id} className="action-card" style={{ cursor: 'default' }}>
                      <div className="action-icon">🩺</div>
                      <div>
                        <h4>{cleanName(d.full_name)}</h4>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

        </div>
      </main>
    </div>
  );
}