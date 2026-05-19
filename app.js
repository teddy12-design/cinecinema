// Movies Data
const movies = [
  {
    title: 'Interstellar',
    genre: 'Sci-Fi',
    duration: '2h 49m',
    image: 'https://image.tmdb.org/t/p/w500/rAiYTfKGqDCRIIqo664sY9XZIvQ.jpg'
  },
  {
    title: 'Dune Part Two',
    genre: 'Adventure',
    duration: '2h 46m',
    image: 'https://image.tmdb.org/t/p/w500/1pdfLvkbY9ohJlCjQH2CZjjYVvJ.jpg'
  },
  {
    title: 'Joker',
    genre: 'Thriller',
    duration: '2h 2m',
    image: 'https://image.tmdb.org/t/p/w500/udDclJoHjfjb8Ekgsd4FDteOkCU.jpg'
  }
];


const movieContainer = document.getElementById('movieContainer');
const seatContainer = document.getElementById('seatContainer');

const selectedMovie = document.getElementById('selectedMovie');
const seatNumbers = document.getElementById('seatNumbers');
const ticketCount = document.getElementById('ticketCount');
const total = document.getElementById('total');

const modal = document.getElementById('modal');

let currentMovie = '';
let selectedSeats = [];
let ticketPrice = 12;


// Render Movies
function renderMovies() {

  movies.forEach(movie => {

    movieContainer.innerHTML += `
      <div class="movie-card">
        <img src="${movie.image}" alt="${movie.title}">

        <div class="movie-content">
          <h3>${movie.title}</h3>

          <p>${movie.genre} • ${movie.duration}</p>

          <button onclick="selectMovie('${movie.title}')">
            Select Movie
          </button>
        </div>
      </div>
    `;

  });
}

renderMovies();


// Select Movie
function selectMovie(movie) {
  currentMovie = movie;
  selectedMovie.textContent = movie;

  localStorage.setItem('movie', movie);
  
  // Scroll to booking section
  document.getElementById('booking').scrollIntoView({ behavior: 'smooth' });
}


// Create Seats
function createSeats() {

  for (let i = 1; i <= 40; i++) {

    const seat = document.createElement('div');

    seat.classList.add('seat', 'available');

    // Random occupied seats
    if (Math.random() < 0.2) {
      seat.classList.remove('available');
      seat.classList.add('occupied');
    }

    seat.dataset.number = i;


    seat.addEventListener('click', () => {

      if (seat.classList.contains('occupied')) {
        return;
      }

      seat.classList.toggle('selected');

      updateBooking();

    });


    seatContainer.appendChild(seat);
  }
}

createSeats();


// Update Booking
function updateBooking() {

  const selected = document.querySelectorAll('.seat.selected');

  selectedSeats = [];

  selected.forEach(seat => {
    selectedSeats.push(seat.dataset.number);
  });


  seatNumbers.textContent = selectedSeats.join(', ');

  ticketCount.textContent = selectedSeats.length;

  total.textContent = selectedSeats.length * ticketPrice;


  localStorage.setItem(
    'selectedSeats',
    JSON.stringify(selectedSeats)
  );
}


// Confirm Booking
const confirmBtn = document.getElementById('confirmBtn');

confirmBtn.addEventListener('click', () => {

  if (!currentMovie) {
    alert('Please select a movie first');
    return;
  }

  if (selectedSeats.length === 0) {
    alert('Please select seats');
    return;
  }

  modal.style.display = 'flex';
});


// Close Modal
const closeModal = document.getElementById('closeModal');

closeModal.addEventListener('click', () => {
  modal.style.display = 'none';

});

// Load Saved Movie
const savedMovie = localStorage.getItem('movie');

if (savedMovie) {
  selectedMovie.textContent = savedMovie;
}