// ── Auth guard ──
const token = localStorage.getItem('token');
const user  = JSON.parse(localStorage.getItem('user') || 'null');
if (!token || !user) { window.location.href = '/'; }

// ── State ──
const params  = new URLSearchParams(window.location.search);
const movieId = params.get('movieId');
let movie         = null;
let selectedSeats = [];
let selectedDate  = '';
let selectedTime  = '';

// ── Generate show dates (next 7 days) ──
function generateDates() {
  const row   = document.getElementById('dateRow');
  const today = new Date();

  for (let i = 0; i < 7; i++) {
    const d = new Date(today);
    d.setDate(today.getDate() + i);

    const btn       = document.createElement('button');
    btn.className   = 'date-btn' + (i === 0 ? ' active' : '');
    btn.textContent = i === 0
      ? 'Today'
      : d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
    btn.dataset.date = d.toISOString().split('T')[0];

    btn.addEventListener('click', () => {
      document.querySelectorAll('.date-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      selectedDate = btn.dataset.date;
      document.getElementById('sumDate').textContent = btn.textContent;
    });

    row.appendChild(btn);
  }

  selectedDate = today.toISOString().split('T')[0];
  document.getElementById('sumDate').textContent = 'Today';
}

// ── Generate show times ──
function generateTimes() {
  const row   = document.getElementById('timeRow');
  const times = ['10:00 AM', '1:00 PM', '4:00 PM', '7:00 PM', '10:00 PM'];

  times.forEach((t, i) => {
    const btn       = document.createElement('button');
    btn.className   = 'time-btn' + (i === 0 ? ' active' : '');
    btn.textContent = t;

    btn.addEventListener('click', () => {
      document.querySelectorAll('.time-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      selectedTime = t;
      document.getElementById('sumTime').textContent = t;
    });

    row.appendChild(btn);
  });

  selectedTime = times[0];
  document.getElementById('sumTime').textContent = times[0];
}

// ── Load movie then build seats ──
async function loadMovie() {
  if (!movieId) { window.location.href = '/home'; return; }

  try {
    const res  = await fetch(`/api/movies/${movieId}`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    const data = await res.json();
    movie = data.movie;

    if (!movie) { alert('Movie not found'); window.location.href = '/home'; return; }

    document.title = `Book ${movie.title} - CineSeat`;

    document.getElementById('movieInfoBar').innerHTML = `
      <img src="${movie.image}" alt="${movie.title}">
      <div>
        <h2>${movie.title}</h2>
        <p>🎬 ${movie.director}</p>
        <p>⏱ ${movie.duration} &nbsp;|&nbsp; 🌐 ${movie.language}</p>
        <p>💰 ETB ${movie.ticketPrice} per seat</p>
      </div>
    `;

    document.getElementById('sumMovie').textContent = movie.title;

    buildSeats();
  } catch (err) {
    console.error('Failed to load movie:', err);
    document.getElementById('movieInfoBar').innerHTML =
      '<p style="color:#ef4444;padding:20px">Failed to load movie. Please go back and try again.</p>';
  }
}

// ── Build seat grid ──
function buildSeats() {
  const container = document.getElementById('seatContainer');
  container.innerHTML = '';

  for (let i = 1; i <= 48; i++) {
    const seat = document.createElement('div');
    const isOccupied = Math.random() < 0.2;

    seat.className   = 'seat ' + (isOccupied ? 'occupied' : 'available');
    seat.textContent = i;
    seat.dataset.num = i;

    if (!isOccupied) {
      seat.addEventListener('click', function () {
        if (this.classList.contains('occupied')) return;

        if (this.classList.contains('selected')) {
          this.classList.remove('selected');
          this.classList.add('available');
        } else {
          this.classList.remove('available');
          this.classList.add('selected');
        }
        updateSummary();
      });
    }

    container.appendChild(seat);
  }

  console.log('✅ Seats built:', container.children.length);
}

// ── Update summary ──
function updateSummary() {
  const selected = document.querySelectorAll('#seatContainer .seat.selected');
  selectedSeats  = Array.from(selected).map(s => s.dataset.num);

  document.getElementById('sumSeats').textContent =
    selectedSeats.length ? selectedSeats.join(', ') : 'None';
  document.getElementById('sumCount').textContent = selectedSeats.length;
  document.getElementById('sumTotal').textContent =
    `ETB ${selectedSeats.length * (movie?.ticketPrice || 0)}`;
}

// ── Confirm booking ──
document.getElementById('confirmBtn').addEventListener('click', async () => {
  if (!selectedSeats.length) {
    alert('Please select at least one seat.');
    return;
  }

  const paymentMethod = document.querySelector('input[name="payment"]:checked').value;

  try {
    const bookRes = await fetch('/api/bookings', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`
      },
      body: JSON.stringify({
        movieId,
        seats: selectedSeats,
        showDate: selectedDate,
        showTime: selectedTime,
        paymentMethod
      })
    });

    const bookData = await bookRes.json();

    if (!bookRes.ok) {
      alert(bookData.message || 'Booking failed');
      return;
    }

    const bookingId = bookData.booking.id;

    // Chapa payment redirect
    if (paymentMethod === 'chapa') {
      const payRes  = await fetch('/api/payment/initialize', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ bookingId })
      });

      const payData = await payRes.json();

      if (payRes.ok && payData.checkoutUrl) {
        window.location.href = payData.checkoutUrl;
        return;
      }
    }

    // Telebirr / CBE — demo success
    document.getElementById('successMsg').textContent =
      `${selectedSeats.length} seat(s) reserved for "${movie.title}". ` +
      `Payment via ${paymentMethod.toUpperCase()} — ETB ${bookData.totalAmount}.`;
    document.getElementById('successModal').classList.add('open');

  } catch (err) {
    console.error('Booking error:', err);
    alert('Something went wrong. Please try again.');
  }
});

// ── Init ──
generateDates();
generateTimes();
loadMovie();
