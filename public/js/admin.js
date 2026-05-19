// ── Auth guard (admin only) ──
const token = localStorage.getItem('token');
const user  = JSON.parse(localStorage.getItem('user') || 'null');

if (!token || !user || user.role !== 'admin') {
  window.location.href = '/';
}

document.getElementById('adminName').textContent = user?.name || 'Admin';

// ── Section navigation ──
function showSection(name) {
  document.querySelectorAll('.section').forEach(s => s.classList.remove('active'));
  document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));

  document.getElementById(`${name}Section`).classList.add('active');
  event.currentTarget.classList.add('active');
  document.getElementById('pageTitle').textContent =
    name.charAt(0).toUpperCase() + name.slice(1);

  if (name === 'movies')   loadMovies();
  if (name === 'bookings') loadBookings();
  if (name === 'users')    loadUsers();
}

function toggleSidebar() {
  document.getElementById('sidebar').classList.toggle('open');
}

// ── API helper ──
async function api(url, options = {}) {
  const res = await fetch(url, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
      ...(options.headers || {})
    }
  });
  return res.json();
}

// ── Dashboard ──
async function loadDashboard() {
  const [moviesData, bookingsData] = await Promise.all([
    api('/api/movies'),
    api('/api/bookings')
  ]);

  const movies   = moviesData.movies   || [];
  const bookings = bookingsData.bookings || [];

  document.getElementById('totalMovies').textContent   = movies.length;
  document.getElementById('totalBookings').textContent = bookings.length;

  const revenue = bookings
    .filter(b => b.paymentStatus === 'completed')
    .reduce((sum, b) => sum + b.totalAmount, 0);

  document.getElementById('totalRevenue').textContent = `ETB ${revenue.toLocaleString()}`;

  // Recent bookings table
  const tbody = document.getElementById('recentBookingsBody');
  tbody.innerHTML = bookings.slice(0, 8).map(b => `
    <tr>
      <td>${b.user?.name || '—'}</td>
      <td>${b.movie?.title || '—'}</td>
      <td>${b.seats?.join(', ') || '—'}</td>
      <td>ETB ${b.totalAmount}</td>
      <td><span class="badge ${b.paymentStatus}">${b.paymentStatus}</span></td>
      <td>${new Date(b.createdAt).toLocaleDateString()}</td>
    </tr>
  `).join('');

  // Fetch user count separately
  try {
    const usersData = await api('/api/auth/users');
    document.getElementById('totalUsers').textContent = usersData.users?.length || 0;
  } catch (_) {}
}

// ── Movies ──
async function loadMovies() {
  const data   = await api('/api/movies');
  const movies = data.movies || [];
  const tbody  = document.getElementById('moviesTableBody');

  tbody.innerHTML = movies.map(m => `
    <tr>
      <td><img src="${m.image}" class="table-poster" alt="${m.title}"></td>
      <td>${m.title}</td>
      <td>${m.genre.join(', ')}</td>
      <td><span class="badge ${m.status}">${m.status}</span></td>
      <td>ETB ${m.ticketPrice}</td>
      <td>
        <div class="action-btns">
          <button class="btn-edit" onclick="editMovie('${m.id}')">Edit</button>
          <button class="btn-delete" onclick="openDeleteModal('${m.id}')">Delete</button>
        </div>
      </td>
    </tr>
  `).join('');
}

// ── Bookings ──
async function loadBookings() {
  const data     = await api('/api/bookings');
  const bookings = data.bookings || [];
  const tbody    = document.getElementById('bookingsTableBody');

  tbody.innerHTML = bookings.map(b => `
    <tr>
      <td>${b.user?.name || '—'}</td>
      <td>${b.movie?.title || '—'}</td>
      <td>${b.seats?.join(', ') || '—'}</td>
      <td>ETB ${b.totalAmount}</td>
      <td><span class="badge ${b.paymentStatus}">${b.paymentStatus}</span></td>
      <td><span class="badge ${b.bookingStatus}">${b.bookingStatus}</span></td>
      <td>${new Date(b.createdAt).toLocaleDateString()}</td>
    </tr>
  `).join('');
}

// ── Users ──
async function loadUsers() {
  try {
    const data  = await api('/api/auth/users');
    const users = data.users || [];
    const tbody = document.getElementById('usersTableBody');

    tbody.innerHTML = users.map(u => `
      <tr>
        <td>${u.name}</td>
        <td>${u.email}</td>
        <td>${u.phone || '—'}</td>
        <td><span class="badge ${u.role}">${u.role}</span></td>
        <td>${new Date(u.createdAt).toLocaleDateString()}</td>
      </tr>
    `).join('');
  } catch (_) {
    document.getElementById('usersTableBody').innerHTML =
      '<tr><td colspan="5" style="text-align:center;color:#666;padding:30px">Could not load users</td></tr>';
  }
}

// ── Movie Form ──
let editingMovieId = null;

function openMovieForm(movie = null) {
  editingMovieId = null;
  document.getElementById('formTitle').textContent = 'Add Movie';
  document.getElementById('movieForm').reset();
  document.getElementById('movieId').value = '';
  document.getElementById('movieFormModal').classList.add('open');
}

async function editMovie(id) {
  const data  = await api(`/api/movies/${id}`);
  const movie = data.movie;

  editingMovieId = id;
  document.getElementById('formTitle').textContent = 'Edit Movie';

  document.getElementById('movieId').value      = movie.id;
  document.getElementById('fTitle').value       = movie.title;
  document.getElementById('fDirector').value    = movie.director;
  document.getElementById('fDuration').value    = movie.duration;
  document.getElementById('fReleaseDate').value = movie.releaseDate?.split('T')[0] || '';
  document.getElementById('fLanguage').value    = movie.language;
  document.getElementById('fRating').value      = movie.rating;
  document.getElementById('fPrice').value       = movie.ticketPrice;
  document.getElementById('fStatus').value      = movie.status;
  document.getElementById('fGenre').value       = movie.genre.join(', ');
  document.getElementById('fCast').value        = movie.cast.join(', ');
  document.getElementById('fImage').value       = movie.image;
  document.getElementById('fStoryline').value   = movie.storyline;

  document.getElementById('movieFormModal').classList.add('open');
}

function closeMovieForm() {
  document.getElementById('movieFormModal').classList.remove('open');
}

document.getElementById('movieForm').addEventListener('submit', async (e) => {
  e.preventDefault();

  const payload = {
    title:       document.getElementById('fTitle').value,
    director:    document.getElementById('fDirector').value,
    duration:    document.getElementById('fDuration').value,
    releaseDate: document.getElementById('fReleaseDate').value,
    language:    document.getElementById('fLanguage').value,
    rating:      parseFloat(document.getElementById('fRating').value) || 0,
    ticketPrice: parseFloat(document.getElementById('fPrice').value),
    status:      document.getElementById('fStatus').value,
    genre:       document.getElementById('fGenre').value.split(',').map(g => g.trim()).filter(Boolean),
    cast:        document.getElementById('fCast').value.split(',').map(c => c.trim()).filter(Boolean),
    image:       document.getElementById('fImage').value,
    storyline:   document.getElementById('fStoryline').value
  };

  const id     = document.getElementById('movieId').value;
  const method = id ? 'PUT' : 'POST';
  const url    = id ? `/api/movies/${id}` : '/api/movies';

  const data = await api(url, { method, body: JSON.stringify(payload) });

  if (data.movie) {
    closeMovieForm();
    loadMovies();
    loadDashboard();
  } else {
    alert(data.message || 'Failed to save movie');
  }
});

// ── Delete ──
let deleteMovieId = null;

function openDeleteModal(id) {
  deleteMovieId = id;
  document.getElementById('deleteModal').classList.add('open');
}

function closeDeleteModal() {
  deleteMovieId = null;
  document.getElementById('deleteModal').classList.remove('open');
}

async function confirmDelete() {
  if (!deleteMovieId) return;

  await api(`/api/movies/${deleteMovieId}`, { method: 'DELETE' });
  closeDeleteModal();
  loadMovies();
  loadDashboard();
}

// ── Logout ──
async function logout() {
  await fetch('/api/auth/logout', { method: 'POST' });
  localStorage.removeItem('token');
  localStorage.removeItem('user');
  window.location.href = '/';
}

// ── Close modals on backdrop ──
document.querySelectorAll('.modal').forEach(modal => {
  modal.addEventListener('click', (e) => {
    if (e.target === modal) modal.classList.remove('open');
  });
});

// ── Init ──
loadDashboard();
