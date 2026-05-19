const express  = require('express');
const mongoose = require('mongoose');
const session  = require('express-session');
const cors     = require('cors');
const path     = require('path');
const bcrypt   = require('bcryptjs');
const jwt      = require('jsonwebtoken');
const axios    = require('axios');
require('dotenv').config();

const app = express();

// ── Middleware ──
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static('public'));
app.use(session({
  secret: process.env.SESSION_SECRET || 'cineseat_secret',
  resave: false,
  saveUninitialized: false,
  cookie: { httpOnly: true, maxAge: 7 * 24 * 60 * 60 * 1000 }
}));

// ── MongoDB Connection ──
mongoose.connect(process.env.MONGODB_URI)
  .then(() => console.log('✅ Connected to MongoDB Atlas'))
  .catch(err => console.error('❌ MongoDB error:', err.message));

// ── Schemas ──
const userSchema = new mongoose.Schema({
  name:      { type: String, required: true, trim: true },
  email:     { type: String, required: true, unique: true, lowercase: true },
  password:  { type: String, required: true },
  phone:     { type: String, default: '' },
  role:      { type: String, enum: ['user', 'admin'], default: 'user' }
}, { timestamps: true });

userSchema.pre('save', async function(next) {
  if (!this.isModified('password')) return next();
  this.password = await bcrypt.hash(this.password, 10);
  next();
});

userSchema.methods.comparePassword = function(candidate) {
  return bcrypt.compare(candidate, this.password);
};

const movieSchema = new mongoose.Schema({
  title:       { type: String, required: true },
  genre:       [String],
  duration:    String,
  releaseDate: Date,
  director:    String,
  cast:        [String],
  storyline:   String,
  image:       String,
  rating:      { type: Number, default: 0 },
  language:    { type: String, default: 'English' },
  status:      { type: String, enum: ['now-showing', 'coming-soon', 'archived'], default: 'now-showing' },
  ticketPrice: { type: Number, default: 150 }
}, { timestamps: true });

const bookingSchema = new mongoose.Schema({
  user:          { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  movie:         { type: mongoose.Schema.Types.ObjectId, ref: 'Movie', required: true },
  seats:         [String],
  showDate:      Date,
  showTime:      String,
  totalAmount:   Number,
  paymentMethod: { type: String, enum: ['chapa', 'telebirr', 'cbe'] },
  paymentStatus: { type: String, enum: ['pending', 'completed', 'failed'], default: 'pending' },
  bookingStatus: { type: String, enum: ['confirmed', 'cancelled', 'completed'], default: 'confirmed' },
  transactionId: String
}, { timestamps: true });

const User    = mongoose.model('User',    userSchema);
const Movie   = mongoose.model('Movie',   movieSchema);
const Booking = mongoose.model('Booking', bookingSchema);

// ── Auth helpers ──
function getToken(req) {
  return req.headers.authorization?.split(' ')[1] || req.session?.token;
}

async function authenticate(req, res, next) {
  try {
    const token = getToken(req);
    if (!token) return res.status(401).json({ message: 'Authentication required' });
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const user = await User.findById(decoded.userId).select('-password');
    if (!user) return res.status(401).json({ message: 'User not found' });
    req.user = user;
    next();
  } catch {
    res.status(401).json({ message: 'Invalid or expired token' });
  }
}

function isAdmin(req, res, next) {
  if (req.user?.role === 'admin') return next();
  res.status(403).json({ message: 'Admin access required' });
}

// ════════════════════════════════════════
//  AUTH ROUTES
// ════════════════════════════════════════

app.post('/api/auth/register', async (req, res) => {
  try {
    const { name, email, password, phone } = req.body;
    if (await User.findOne({ email }))
      return res.status(400).json({ message: 'Email already registered' });

    const user  = await User.create({ name, email, password, phone });
    const token = jwt.sign({ userId: user._id, role: user.role }, process.env.JWT_SECRET, { expiresIn: '7d' });

    res.status(201).json({ message: 'Registration successful', token,
      user: { id: user._id, name: user.name, email: user.email, role: user.role } });
  } catch (err) {
    res.status(500).json({ message: 'Server error', error: err.message });
  }
});

app.post('/api/auth/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    const user = await User.findOne({ email });
    if (!user || !(await user.comparePassword(password)))
      return res.status(401).json({ message: 'Invalid email or password' });

    const token = jwt.sign({ userId: user._id, role: user.role }, process.env.JWT_SECRET, { expiresIn: '7d' });
    req.session.token = token;

    res.json({ message: 'Login successful', token,
      user: { id: user._id, name: user.name, email: user.email, role: user.role } });
  } catch (err) {
    res.status(500).json({ message: 'Server error', error: err.message });
  }
});

app.post('/api/auth/logout', (req, res) => {
  req.session.destroy();
  res.json({ message: 'Logout successful' });
});

app.get('/api/auth/me', authenticate, (req, res) => {
  res.json({ user: req.user });
});

app.get('/api/auth/users', authenticate, isAdmin, async (req, res) => {
  const users = await User.find().select('-password').sort({ createdAt: -1 });
  res.json({ users });
});

// ════════════════════════════════════════
//  MOVIE ROUTES
// ════════════════════════════════════════

app.get('/api/movies', async (req, res) => {
  try {
    const query = {};
    if (req.query.status) query.status = req.query.status;
    if (req.query.genre)  query.genre  = req.query.genre;
    const movies = await Movie.find(query).sort({ createdAt: -1 });
    // Map _id to id for frontend compatibility
    res.json({ movies: movies.map(m => ({ ...m.toObject(), id: m._id })) });
  } catch (err) {
    res.status(500).json({ message: 'Server error', error: err.message });
  }
});

app.get('/api/movies/:id', async (req, res) => {
  try {
    const movie = await Movie.findById(req.params.id);
    if (!movie) return res.status(404).json({ message: 'Movie not found' });
    res.json({ movie: { ...movie.toObject(), id: movie._id } });
  } catch (err) {
    res.status(500).json({ message: 'Server error', error: err.message });
  }
});

app.post('/api/movies', authenticate, isAdmin, async (req, res) => {
  try {
    const movie = await Movie.create(req.body);
    res.status(201).json({ message: 'Movie created', movie: { ...movie.toObject(), id: movie._id } });
  } catch (err) {
    res.status(500).json({ message: 'Server error', error: err.message });
  }
});

app.put('/api/movies/:id', authenticate, isAdmin, async (req, res) => {
  try {
    const movie = await Movie.findByIdAndUpdate(req.params.id, req.body, { new: true });
    if (!movie) return res.status(404).json({ message: 'Movie not found' });
    res.json({ message: 'Movie updated', movie: { ...movie.toObject(), id: movie._id } });
  } catch (err) {
    res.status(500).json({ message: 'Server error', error: err.message });
  }
});

app.delete('/api/movies/:id', authenticate, isAdmin, async (req, res) => {
  try {
    const movie = await Movie.findByIdAndDelete(req.params.id);
    if (!movie) return res.status(404).json({ message: 'Movie not found' });
    res.json({ message: 'Movie deleted' });
  } catch (err) {
    res.status(500).json({ message: 'Server error', error: err.message });
  }
});

// ════════════════════════════════════════
//  BOOKING ROUTES
// ════════════════════════════════════════

app.post('/api/bookings', authenticate, async (req, res) => {
  try {
    const { movieId, seats, showDate, showTime, paymentMethod } = req.body;
    const movie = await Movie.findById(movieId);
    if (!movie) return res.status(404).json({ message: 'Movie not found' });

    const booking = await Booking.create({
      user: req.user._id, movie: movieId, seats, showDate, showTime,
      totalAmount: seats.length * movie.ticketPrice, paymentMethod
    });

    res.status(201).json({ message: 'Booking created',
      booking: { ...booking.toObject(), id: booking._id },
      totalAmount: booking.totalAmount });
  } catch (err) {
    res.status(500).json({ message: 'Server error', error: err.message });
  }
});

app.get('/api/bookings/my-bookings', authenticate, async (req, res) => {
  try {
    const bookings = await Booking.find({ user: req.user._id })
      .populate('movie').sort({ createdAt: -1 });
    res.json({ bookings: bookings.map(b => ({ ...b.toObject(), id: b._id })) });
  } catch (err) {
    res.status(500).json({ message: 'Server error', error: err.message });
  }
});

app.get('/api/bookings', authenticate, isAdmin, async (req, res) => {
  try {
    const bookings = await Booking.find()
      .populate('movie').populate('user', 'name email').sort({ createdAt: -1 });
    res.json({ bookings: bookings.map(b => ({ ...b.toObject(), id: b._id })) });
  } catch (err) {
    res.status(500).json({ message: 'Server error', error: err.message });
  }
});

app.get('/api/bookings/:id', authenticate, async (req, res) => {
  try {
    const booking = await Booking.findById(req.params.id).populate('movie').populate('user', 'name email phone');
    if (!booking) return res.status(404).json({ message: 'Booking not found' });
    if (booking.user._id.toString() !== req.user._id.toString() && req.user.role !== 'admin')
      return res.status(403).json({ message: 'Access denied' });
    res.json({ booking: { ...booking.toObject(), id: booking._id } });
  } catch (err) {
    res.status(500).json({ message: 'Server error', error: err.message });
  }
});

app.patch('/api/bookings/:id/cancel', authenticate, async (req, res) => {
  try {
    const booking = await Booking.findById(req.params.id);
    if (!booking) return res.status(404).json({ message: 'Booking not found' });
    if (booking.user.toString() !== req.user._id.toString())
      return res.status(403).json({ message: 'Access denied' });
    booking.bookingStatus = 'cancelled';
    await booking.save();
    res.json({ message: 'Booking cancelled', booking });
  } catch (err) {
    res.status(500).json({ message: 'Server error', error: err.message });
  }
});

// ════════════════════════════════════════
//  PAYMENT ROUTES
// ════════════════════════════════════════

app.post('/api/payment/initialize', authenticate, async (req, res) => {
  try {
    const { bookingId } = req.body;
    const booking = await Booking.findById(bookingId).populate('movie');
    if (!booking) return res.status(404).json({ message: 'Booking not found' });
    if (booking.user.toString() !== req.user._id.toString())
      return res.status(403).json({ message: 'Access denied' });

    const txRef = `CINESEAT-${bookingId}-${Date.now()}`;
    const paymentData = {
      amount: booking.totalAmount, currency: 'ETB',
      email: req.user.email,
      first_name: req.user.name.split(' ')[0],
      last_name:  req.user.name.split(' ')[1] || '',
      phone_number: req.user.phone || '',
      tx_ref: txRef,
      callback_url: `${process.env.CHAPA_CALLBACK_URL}?bookingId=${bookingId}`,
      return_url: `${process.env.APP_URL || 'http://localhost:3000'}/home`,
      customization: {
        title: 'CineSeat Movie Booking',
        description: `${booking.movie?.title} - ${booking.seats.length} seat(s)`
      }
    };

    const response = await axios.post(
      'https://api.chapa.co/v1/transaction/initialize', paymentData,
      { headers: { Authorization: `Bearer ${process.env.CHAPA_SECRET_KEY}`, 'Content-Type': 'application/json' } }
    );

    booking.transactionId = txRef;
    await booking.save();

    res.json({ message: 'Payment initialized', checkoutUrl: response.data.data.checkout_url, transactionId: txRef });
  } catch (err) {
    res.status(500).json({ message: 'Payment failed', error: err.response?.data?.message || err.message });
  }
});

app.post('/api/payment/callback', async (req, res) => {
  try {
    const { bookingId } = req.query;
    const { tx_ref }   = req.body;
    const booking = await Booking.findById(bookingId);
    if (!booking) return res.status(404).json({ message: 'Booking not found' });

    const verify = await axios.get(
      `https://api.chapa.co/v1/transaction/verify/${tx_ref}`,
      { headers: { Authorization: `Bearer ${process.env.CHAPA_SECRET_KEY}` } }
    );

    booking.paymentStatus = verify.data?.data?.status === 'success' ? 'completed' : 'failed';
    booking.transactionId = tx_ref;
    await booking.save();
    res.json({ message: `Payment ${booking.paymentStatus}` });
  } catch (err) {
    res.status(500).json({ message: 'Callback failed' });
  }
});

// ════════════════════════════════════════
//  PAGE ROUTES
// ════════════════════════════════════════

app.get('/',         (req, res) => res.sendFile(path.join(__dirname, 'public', 'login.html')));
app.get('/register', (req, res) => res.sendFile(path.join(__dirname, 'public', 'register.html')));
app.get('/home',     (req, res) => res.sendFile(path.join(__dirname, 'public', 'home.html')));
app.get('/admin',    (req, res) => res.sendFile(path.join(__dirname, 'public', 'admin.html')));
app.get('/booking',  (req, res) => res.sendFile(path.join(__dirname, 'public', 'booking.html')));

// ════════════════════════════════════════
//  SEED DEFAULT DATA
// ════════════════════════════════════════

async function seedData() {
  // Admin user
  const adminExists = await User.findOne({ email: process.env.ADMIN_EMAIL });
  if (!adminExists) {
    await User.create({
      name: 'Admin', email: process.env.ADMIN_EMAIL,
      password: process.env.ADMIN_PASSWORD, role: 'admin'
    });
    console.log('✅ Admin user created →', process.env.ADMIN_EMAIL);
  }

  // Seed movies if empty
  const count = await Movie.countDocuments();
  if (count === 0) {
    await Movie.insertMany([
      {
        title: 'Interstellar', genre: ['Sci-Fi', 'Drama', 'Adventure'],
        duration: '2h 49m', releaseDate: new Date('2014-11-07'),
        director: 'Christopher Nolan',
        cast: ['Matthew McConaughey', 'Anne Hathaway', 'Jessica Chastain', 'Michael Caine'],
        storyline: 'When Earth becomes uninhabitable, a former NASA pilot leads a team of astronauts through a wormhole near Saturn in search of a new home for humanity. Facing impossible odds and the mysteries of space-time, Cooper must choose between saving the world and returning to his daughter.',
        image: 'https://image.tmdb.org/t/p/w500/rAiYTfKGqDCRIIqo664sY9XZIvQ.jpg',
        rating: 8.7, language: 'English', status: 'now-showing', ticketPrice: 150
      },
      {
        title: 'Dune: Part Two', genre: ['Sci-Fi', 'Adventure', 'Action'],
        duration: '2h 46m', releaseDate: new Date('2024-03-01'),
        director: 'Denis Villeneuve',
        cast: ['Timothée Chalamet', 'Zendaya', 'Rebecca Ferguson', 'Josh Brolin'],
        storyline: 'Paul Atreides unites with Chani and the Fremen while seeking revenge against the conspirators who destroyed his family. Facing a choice between the love of his life and the fate of the known universe, he must prevent a terrible future only he can foresee.',
        image: 'https://image.tmdb.org/t/p/w500/1pdfLvkbY9ohJlCjQH2CZjjYVvJ.jpg',
        rating: 8.5, language: 'English', status: 'now-showing', ticketPrice: 180
      },
      {
        title: 'Joker', genre: ['Thriller', 'Drama', 'Crime'],
        duration: '2h 2m', releaseDate: new Date('2019-10-04'),
        director: 'Todd Phillips',
        cast: ['Joaquin Phoenix', 'Robert De Niro', 'Zazie Beetz', 'Frances Conroy'],
        storyline: 'Arthur Fleck, a failed stand-up comedian, is disregarded and mistreated by society. As he descends into madness, he transforms into the iconic villain Joker — a symbol of chaos and rebellion against a corrupt Gotham City.',
        image: 'https://image.tmdb.org/t/p/w500/udDclJoHjfjb8Ekgsd4FDteOkCU.jpg',
        rating: 8.4, language: 'English', status: 'now-showing', ticketPrice: 130
      },
      {
        title: 'Oppenheimer', genre: ['Drama', 'History', 'Thriller'],
        duration: '3h 0m', releaseDate: new Date('2023-07-21'),
        director: 'Christopher Nolan',
        cast: ['Cillian Murphy', 'Emily Blunt', 'Matt Damon', 'Robert Downey Jr.'],
        storyline: 'The story of J. Robert Oppenheimer, the theoretical physicist who led the Manhattan Project to develop the first nuclear weapons during World War II. A gripping exploration of genius, moral ambiguity, and the devastating consequences of scientific discovery.',
        image: 'https://image.tmdb.org/t/p/w500/8Gxv8gSFCU0XGDykEGv7zR1n2ua.jpg',
        rating: 8.9, language: 'English', status: 'now-showing', ticketPrice: 200
      },
      {
        title: 'The Dark Knight', genre: ['Action', 'Crime', 'Drama'],
        duration: '2h 32m', releaseDate: new Date('2008-07-18'),
        director: 'Christopher Nolan',
        cast: ['Christian Bale', 'Heath Ledger', 'Aaron Eckhart', 'Maggie Gyllenhaal'],
        storyline: 'Batman raises the stakes in his war on crime. With the help of Lt. Jim Gordon and District Attorney Harvey Dent, he sets out to dismantle the remaining criminal organizations that plague Gotham City. But a mysterious anarchist known as the Joker emerges and throws the city into chaos.',
        image: 'https://image.tmdb.org/t/p/w500/qJ2tW6WMUDux911r6m7haRef0WH.jpg',
        rating: 9.0, language: 'English', status: 'now-showing', ticketPrice: 130
      },
      {
        title: 'Avatar: The Way of Water', genre: ['Sci-Fi', 'Action', 'Adventure'],
        duration: '3h 12m', releaseDate: new Date('2022-12-16'),
        director: 'James Cameron',
        cast: ['Sam Worthington', 'Zoe Saldana', 'Sigourney Weaver', 'Kate Winslet'],
        storyline: 'Jake Sully and Neytiri have formed a family and are doing everything to stay together. However, they must leave their home and explore the regions of Pandora when an ancient threat resurfaces. A breathtaking visual journey into the oceans of Pandora.',
        image: 'https://image.tmdb.org/t/p/w500/t6HIqrRAclMCA60NsSmeqe9RmNV.jpg',
        rating: 7.6, language: 'English', status: 'now-showing', ticketPrice: 220
      },
      {
        title: 'Gladiator II', genre: ['Action', 'Drama', 'History'],
        duration: '2h 28m', releaseDate: new Date('2024-11-22'),
        director: 'Ridley Scott',
        cast: ['Paul Mescal', 'Denzel Washington', 'Pedro Pascal', 'Connie Nielsen'],
        storyline: 'Years after witnessing the death of the revered hero Maximus, Lucius is forced to enter the Colosseum after his home is conquered by the tyrannical Emperors who now lead Rome. With rage in his heart and the future of the Empire at stake, Lucius must look to his past to find strength.',
        image: 'https://image.tmdb.org/t/p/w500/2cxhvwyEwRlysAmRH4iodkvo0z5.jpg',
        rating: 7.4, language: 'English', status: 'now-showing', ticketPrice: 190
      },
      {
        title: 'Mission: Impossible 8', genre: ['Action', 'Thriller', 'Adventure'],
        duration: '2h 49m', releaseDate: new Date('2025-05-23'),
        director: 'Christopher McQuarrie',
        cast: ['Tom Cruise', 'Hayley Atwell', 'Ving Rhames', 'Simon Pegg'],
        storyline: 'Ethan Hunt and his IMF team must track down a terrifying new weapon that threatens all of humanity before it falls into the wrong hands. The final chapter of the most thrilling spy franchise in cinema history.',
        image: 'https://image.tmdb.org/t/p/w500/z53D72EAOxGRqdr7KXXWp9dJiDe.jpg',
        rating: 8.2, language: 'English', status: 'coming-soon', ticketPrice: 200
      }
    ]);
    console.log('✅ Seeded 8 movies');
  }
}

// ── Start ──
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`🚀 CineSeat running → http://localhost:${PORT}`);
});

mongoose.connection.once('open', async () => {
  await seedData();
  console.log(`\n📋 Admin login:`);
  console.log(`   Email:    ${process.env.ADMIN_EMAIL}`);
  console.log(`   Password: ${process.env.ADMIN_PASSWORD}`);
});
