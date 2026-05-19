require('dotenv').config({ path: '../.env' });
const mongoose = require('mongoose');
const Movie = require('./models/Movie');

const movies = [
  {
    title: 'Interstellar',
    genre: ['Sci-Fi', 'Drama', 'Adventure'],
    duration: '2h 49m',
    releaseDate: new Date('2014-11-07'),
    director: 'Christopher Nolan',
    cast: ['Matthew McConaughey', 'Anne Hathaway', 'Jessica Chastain', 'Michael Caine'],
    storyline: 'When Earth becomes uninhabitable, a former NASA pilot leads a team of astronauts through a wormhole near Saturn in search of a new home for humanity. Facing impossible odds and the mysteries of space-time, Cooper must choose between saving the world and returning to his daughter.',
    image: 'https://image.tmdb.org/t/p/w500/rAiYTfKGqDCRIIqo664sY9XZIvQ.jpg',
    rating: 8.7,
    language: 'English',
    status: 'now-showing',
    ticketPrice: 150
  },
  {
    title: 'Dune: Part Two',
    genre: ['Sci-Fi', 'Adventure', 'Action'],
    duration: '2h 46m',
    releaseDate: new Date('2024-03-01'),
    director: 'Denis Villeneuve',
    cast: ['Timothée Chalamet', 'Zendaya', 'Rebecca Ferguson', 'Josh Brolin'],
    storyline: 'Paul Atreides unites with Chani and the Fremen while seeking revenge against the conspirators who destroyed his family. Facing a choice between the love of his life and the fate of the known universe, he must prevent a terrible future only he can foresee.',
    image: 'https://image.tmdb.org/t/p/w500/1pdfLvkbY9ohJlCjQH2CZjjYVvJ.jpg',
    rating: 8.5,
    language: 'English',
    status: 'now-showing',
    ticketPrice: 180
  },
  {
    title: 'Joker',
    genre: ['Thriller', 'Drama', 'Crime'],
    duration: '2h 2m',
    releaseDate: new Date('2019-10-04'),
    director: 'Todd Phillips',
    cast: ['Joaquin Phoenix', 'Robert De Niro', 'Zazie Beetz', 'Frances Conroy'],
    storyline: 'Arthur Fleck, a failed stand-up comedian, is disregarded and mistreated by society. As he descends into madness, he transforms into the iconic villain Joker — a symbol of chaos and rebellion against a corrupt Gotham City.',
    image: 'https://image.tmdb.org/t/p/w500/udDclJoHjfjb8Ekgsd4FDteOkCU.jpg',
    rating: 8.4,
    language: 'English',
    status: 'now-showing',
    ticketPrice: 130
  },
  {
    title: 'Oppenheimer',
    genre: ['Drama', 'History', 'Thriller'],
    duration: '3h 0m',
    releaseDate: new Date('2023-07-21'),
    director: 'Christopher Nolan',
    cast: ['Cillian Murphy', 'Emily Blunt', 'Matt Damon', 'Robert Downey Jr.'],
    storyline: 'The story of J. Robert Oppenheimer, the theoretical physicist who led the Manhattan Project to develop the first nuclear weapons during World War II. A gripping exploration of genius, moral ambiguity, and the devastating consequences of scientific discovery.',
    image: 'https://image.tmdb.org/t/p/w500/8Gxv8gSFCU0XGDykEGv7zR1n2ua.jpg',
    rating: 8.9,
    language: 'English',
    status: 'now-showing',
    ticketPrice: 200
  },
  {
    title: 'The Dark Knight',
    genre: ['Action', 'Crime', 'Drama'],
    duration: '2h 32m',
    releaseDate: new Date('2008-07-18'),
    director: 'Christopher Nolan',
    cast: ['Christian Bale', 'Heath Ledger', 'Aaron Eckhart', 'Maggie Gyllenhaal'],
    storyline: 'Batman raises the stakes in his war on crime. With the help of Lt. Jim Gordon and District Attorney Harvey Dent, he sets out to dismantle the remaining criminal organizations that plague Gotham City. But a mysterious anarchist known as the Joker emerges and throws the city into chaos.',
    image: 'https://image.tmdb.org/t/p/w500/qJ2tW6WMUDux911r6m7haRef0WH.jpg',
    rating: 9.0,
    language: 'English',
    status: 'now-showing',
    ticketPrice: 130
  },
  {
    title: 'Avatar: The Way of Water',
    genre: ['Sci-Fi', 'Action', 'Adventure'],
    duration: '3h 12m',
    releaseDate: new Date('2022-12-16'),
    director: 'James Cameron',
    cast: ['Sam Worthington', 'Zoe Saldana', 'Sigourney Weaver', 'Kate Winslet'],
    storyline: 'Jake Sully and Neytiri have formed a family and are doing everything to stay together. However, they must leave their home and explore the regions of Pandora when an ancient threat resurfaces. A breathtaking visual journey into the oceans of Pandora.',
    image: 'https://image.tmdb.org/t/p/w500/t6HIqrRAclMCA60NsSmeqe9RmNV.jpg',
    rating: 7.6,
    language: 'English',
    status: 'now-showing',
    ticketPrice: 220
  },
  {
    title: 'Gladiator II',
    genre: ['Action', 'Drama', 'History'],
    duration: '2h 28m',
    releaseDate: new Date('2024-11-22'),
    director: 'Ridley Scott',
    cast: ['Paul Mescal', 'Denzel Washington', 'Pedro Pascal', 'Connie Nielsen'],
    storyline: 'Years after witnessing the death of the revered hero Maximus, Lucius is forced to enter the Colosseum after his home is conquered by the tyrannical Emperors who now lead Rome. With rage in his heart and the future of the Empire at stake, Lucius must look to his past to find strength.',
    image: 'https://image.tmdb.org/t/p/w500/2cxhvwyEwRlysAmRH4iodkvo0z5.jpg',
    rating: 7.4,
    language: 'English',
    status: 'now-showing',
    ticketPrice: 190
  },
  {
    title: 'Mission: Impossible 8',
    genre: ['Action', 'Thriller', 'Adventure'],
    duration: '2h 49m',
    releaseDate: new Date('2025-05-23'),
    director: 'Christopher McQuarrie',
    cast: ['Tom Cruise', 'Hayley Atwell', 'Ving Rhames', 'Simon Pegg'],
    storyline: 'Ethan Hunt and his IMF team must track down a terrifying new weapon that threatens all of humanity before it falls into the wrong hands. The final chapter of the most thrilling spy franchise in cinema history.',
    image: 'https://image.tmdb.org/t/p/w500/z53D72EAOxGRqdr7KXXWp9dJiDe.jpg',
    rating: 8.2,
    language: 'English',
    status: 'coming-soon',
    ticketPrice: 200
  }
];

async function seed() {
  try {
    await mongoose.connect(process.env.MONGODB_URI);
    console.log('Connected to MongoDB');

    await Movie.deleteMany({});
    console.log('Cleared existing movies');

    await Movie.insertMany(movies);
    console.log(`✅ Seeded ${movies.length} movies`);

    await mongoose.disconnect();
    process.exit(0);
  } catch (err) {
    console.error('Seed error:', err);
    process.exit(1);
  }
}

seed();
