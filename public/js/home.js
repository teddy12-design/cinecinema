// ── Auth guard ──
const token = localStorage.getItem('token');
const user  = JSON.parse(localStorage.getItem('user') || 'null');

if (!token || !user) {
  window.location.href = '/';
}

document.getElementById('userName').textContent = user?.name || 'User';

let allMovies    = [];
let currentFilter = 'all';

// ── Fetch movies ──
async function fetchMovies(status = '', genre = '') {
  try {
    let url = '/api/movies?';
    if (status && status !== 'all') url += `status=${status}&`;
    if (genre) url += `genre=${genre}`;

    const res  = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
    const data = await res.json();

    allMovies = data.movies || [];
    renderMovies(allMovies);
  } catch (err) {
    console.error('Failed to fetch movies:', err);
  }
}

// ── Render movies ──
function renderMovies(movies) {
  const grid = document.getElementById('movieGrid');

  if (!movies.length) {
    grid.innerHTML = '<p style="color:#666;text-align:center;grid-column:1/-1;padding:60px 0">No movies found.</p>';
    return;
  }

  grid.innerHTML = movies.map(movie => `
    <div class="movie-card" onclick="openMovieDetail('${movie.id}')">
      <img src="${movie.image}" alt="${movie.title}" loading="lazy">
      <div class="movie-card-body">
        <span class="status-badge ${movie.status}">
          ${movie.status === 'now-showing' ? 'Now Showing' : 'Coming Soon'}
        </span>
        <h3>${movie.title}</h3>
        <div class="movie-meta">
          <div class="genre-tags">
            ${movie.genre.slice(0,2).map(g => `<span class="genre-tag">${g}</span>`).join('')}
          </div>
          <div class="rating">⭐ ${Number(movie.rating).toFixed(1)}</div>
        </div>
        <div class="movie-info">
          <span>🎬 ${movie.director}</span>
          <span>⏱ ${movie.duration}</span>
        </div>
        <button
          class="btn-book"
          ${movie.status === 'coming-soon' ? 'disabled' : ''}
          onclick="event.stopPropagation(); goToBooking('${movie.id}')">
          ${movie.status === 'now-showing' ? 'Book Now' : 'Coming Soon'}
        </button>
      </div>
    </div>
  `).join('');
}

// ── Filter buttons ──
function filterMovies(status) {
  currentFilter = status;
  document.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
  event.target.classList.add('active');

  const genre = document.getElementById('genreFilter').value;
  fetchMovies(status === 'all' ? '' : status, genre);

  document.querySelector('.section-title').textContent =
    status === 'coming-soon' ? 'Coming Soon' :
    status === 'now-showing' ? 'Now Showing' : 'All Movies';
}

function filterByGenre() {
  const genre = document.getElementById('genreFilter').value;
  fetchMovies(currentFilter === 'all' ? '' : currentFilter, genre);
}

// ── Movie Detail Modal ──
async function openMovieDetail(id) {
  try {
    const res  = await fetch(`/api/movies/${id}`, { headers: { Authorization: `Bearer ${token}` } });
    const data = await res.json();
    const m    = data.movie;

    if (!m) return;

    document.getElementById('movieDetailContent').innerHTML = `
      <div class="movie-detail-inner">
        <div class="movie-detail-poster">
          <img src="${m.image}" alt="${m.title}">
        </div>
        <div class="movie-detail-info">
          <h2>${m.title}</h2>
          <div class="detail-meta">
            <span>⭐ ${Number(m.rating).toFixed(1)} / 10</span>
            <span>⏱ ${m.duration}</span>
            <span>🌐 ${m.language}</span>
            <span>📅 ${new Date(m.releaseDate).toLocaleDateString()}</span>
          </div>
          <div class="detail-genres">
            ${m.genre.map(g => `<span class="detail-genre-tag">${g}</span>`).join('')}
          </div>
          <div class="storyline-section">
            <h4>Storyline</h4>
            <p>${m.storyline}</p>
          </div>
          <div class="storyline-section">
            <h4>Director</h4>
            <p>${m.director}</p>
          </div>
          <div class="cast-section">
            <h4>Cast</h4>
            <div class="cast-list">
              ${m.cast.map(c => `<span class="cast-tag">${c}</span>`).join('')}
            </div>
          </div>
          <div class="price-row">
            <span class="price">ETB ${m.ticketPrice} / seat</span>
            ${m.status === 'now-showing'
              ? `<button class="btn-book-now" onclick="goToBooking('${m.id}')">Book Now</button>`
              : `<button class="btn-book-now" disabled style="background:#444;cursor:not-allowed">Coming Soon</button>`}
          </div>
        </div>
      </div>
    `;

    document.getElementById('movieModal').classList.add('open');
  } catch (err) {
    console.error('Failed to load movie detail:', err);
  }
}

function closeModal() {
  document.getElementById('movieModal').classList.remove('open');
}

// ── Navigate to booking ──
function goToBooking(movieId) {
  if (!movieId || movieId === 'undefined') {
    alert('Movie ID missing. Please go back and select a movie.');
    return;
  }
  closeModal();
  window.location.href = `/booking?movieId=${movieId}`;
}

// ── My Bookings ──
async function showMyBookings() {
  try {
    const res      = await fetch('/api/bookings/my-bookings', { headers: { Authorization: `Bearer ${token}` } });
    const data     = await res.json();
    const bookings = data.bookings || [];
    const list     = document.getElementById('bookingsList');

    if (!bookings.length) {
      list.innerHTML = '<div class="no-bookings"><p>No bookings yet.</p></div>';
    } else {
      list.innerHTML = bookings.map(b => `
        <div class="booking-item">
          <img src="${b.movie?.image || ''}" alt="${b.movie?.title || ''}">
          <div class="booking-info">
            <h4>${b.movie?.title || 'Unknown Movie'}</h4>
            <p>📅 ${new Date(b.showDate).toLocaleDateString()} at ${b.showTime}</p>
            <p>💺 Seats: ${b.seats.join(', ')}</p>
            <p>💰 Total: ETB ${b.totalAmount}</p>
          </div>
          <span class="booking-status ${b.bookingStatus}">${b.bookingStatus}</span>
        </div>
      `).join('');
    }

    document.getElementById('bookingsModal').classList.add('open');
  } catch (err) {
    console.error('Failed to load bookings:', err);
  }
}

function closeBookingsModal() {
  document.getElementById('bookingsModal').classList.remove('open');
}

function showProfile() {
  alert(`Name: ${user.name}\nEmail: ${user.email}`);
}

async function logout() {
  await fetch('/api/auth/logout', { method: 'POST' });
  localStorage.removeItem('token');
  localStorage.removeItem('user');
  window.location.href = '/';
}

// Close modals on backdrop click
document.querySelectorAll('.modal').forEach(modal => {
  modal.addEventListener('click', (e) => {
    if (e.target === modal) modal.classList.remove('open');
  });
});

// ── Init ──
fetchMovies();
