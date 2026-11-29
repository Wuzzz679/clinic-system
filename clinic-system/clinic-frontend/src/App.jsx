import { useEffect, useState } from 'react';
import { api } from './api.js';

export default function App() {
  const [user, setUser] = useState(undefined); // undefined = still checking the session

  useEffect(() => {
    api.get('me.php').then((d) => setUser(d.user)).catch(() => setUser(null));
  }, []);

  if (user === undefined) return <p className="center">Loading…</p>;
  return user ? <Dashboard user={user} onLogout={() => setUser(null)} /> : <AuthPage onLogin={setUser} />;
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
        const d = await api.post('register.php', form);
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
      <h1>Clinic Appointments</h1>
      <p className="sub">{mode === 'login' ? 'Log in to manage your visits.' : 'Create an account to book visits.'}</p>
      <form onSubmit={submit}>
        {mode === 'register' && (
          <label>Full name<input name="full_name" value={form.full_name} onChange={change} required /></label>
        )}
        <label>Email<input name="email" type="email" value={form.email} onChange={change} required /></label>
        <label>Password<input name="password" type="password" minLength={8} value={form.password} onChange={change} required /></label>
        {msg.text && <p className={`note ${msg.type}`}>{msg.text}</p>}
        <button className="primary">{mode === 'login' ? 'Log in' : 'Create account'}</button>
      </form>
      <button className="link" onClick={() => { setMsg({ type: '', text: '' }); setMode(mode === 'login' ? 'register' : 'login'); }}>
        {mode === 'login' ? 'New here? Create an account' : 'Have an account? Log in'}
      </button>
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

  const load = () => api.get('appointments.php').then((d) => setAppointments(d.appointments));

  useEffect(() => {
    api.get('doctors.php').then((d) => setDoctors(d.doctors));
    load().catch((e) => setMsg({ type: 'error', text: e.message }));
  }, []);

  const change = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  async function submit(e) {
    e.preventDefault();
    try {
      const d = editingId
        ? await api.put(`appointments.php?id=${editingId}`, form)
        : await api.post('appointments.php', form);
      setMsg({ type: 'ok', text: d.message });
      setForm(EMPTY);
      setEditingId(null);
      load();
    } catch (err) {
      setMsg({ type: 'error', text: err.message });
    }
  }

  function startEdit(a) {
    setEditingId(a.id);
    setForm({ doctor_id: a.doctor_id, appointment_date: a.appointment_date, appointment_time: a.appointment_time, reason: a.reason, status: a.status });
    setMsg({ type: '', text: '' });
  }

  async function remove(id) {
    if (!window.confirm('Delete this appointment?')) return;
    try {
      const d = await api.del(`appointments.php?id=${id}`);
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

  return (
    <main className="dash">
      <header>
        <h1>Hello, {user.full_name}</h1>
        <button className="link" onClick={logout}>Log out</button>
      </header>

      <section>
        <h2>{editingId ? 'Edit appointment' : 'Book an appointment'}</h2>
        <form onSubmit={submit} className="grid">
          <label>Doctor
            <select name="doctor_id" value={form.doctor_id} onChange={change} required>
              <option value="">Choose a doctor</option>
              {doctors.map((d) => <option key={d.id} value={d.id}>{d.full_name} ({d.specialty})</option>)}
            </select>
          </label>
          <label>Date<input type="date" name="appointment_date" value={form.appointment_date} onChange={change} required /></label>
          <label>Time<input type="time" name="appointment_time" value={form.appointment_time} onChange={change} min="08:00" max="17:00" required /></label>
          <label>Reason for visit<input name="reason" value={form.reason} onChange={change} maxLength={255} required /></label>
          {editingId && (
            <label>Status
              <select name="status" value={form.status} onChange={change}>
                <option>Scheduled</option><option>Completed</option><option>Cancelled</option>
              </select>
            </label>
          )}
          <div className="actions">
            <button className="primary">{editingId ? 'Save changes' : 'Book appointment'}</button>
            {editingId && <button type="button" className="link" onClick={() => { setEditingId(null); setForm(EMPTY); }}>Cancel edit</button>}
          </div>
        </form>
        {msg.text && <p className={`note ${msg.type}`}>{msg.text}</p>}
      </section>

      <section>
        <h2>Your appointments</h2>
        {appointments.length === 0 ? (
          <p className="sub">No appointments yet. Book your first visit above.</p>
        ) : (
          <div className="table-wrap">
            <table>
              <thead><tr><th>Date</th><th>Time</th><th>Doctor</th><th>Reason</th><th>Status</th><th></th></tr></thead>
              <tbody>
                {appointments.map((a) => (
                  <tr key={a.id}>
                    <td>{a.appointment_date}</td>
                    <td>{a.appointment_time}</td>
                    <td>{a.doctor_name}<br /><small>{a.specialty}</small></td>
                    <td>{a.reason}</td>
                    <td><span className={`badge ${a.status.toLowerCase()}`}>{a.status}</span></td>
                    <td className="row-actions">
                      <button className="link" onClick={() => startEdit(a)}>Edit</button>
                      <button className="link danger" onClick={() => remove(a.id)}>Delete</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </main>
  );
}
