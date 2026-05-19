const mongoose = require('mongoose');

const movieSchema = new mongoose.Schema({
  title: {
    type: String,
    required: true,
    trim: true
  },
  genre: {
    type: [String],
    required: true
  },
  duration: {
    type: String,
    required: true
  },
  releaseDate: {
    type: Date,
    required: true
  },
  director: {
    type: String,
    required: true
  },
  cast: [{
    type: String
  }],
  storyline: {
    type: String,
    required: true
  },
  image: {
    type: String,
    required: true
  },
  trailer: {
    type: String
  },
  rating: {
    type: Number,
    min: 0,
    max: 10,
    default: 0
  },
  language: {
    type: String,
    default: 'English'
  },
  status: {
    type: String,
    enum: ['now-showing', 'coming-soon', 'archived'],
    default: 'now-showing'
  },
  ticketPrice: {
    type: Number,
    required: true,
    default: 12
  },
  createdAt: {
    type: Date,
    default: Date.now
  }
});

module.exports = mongoose.model('Movie', movieSchema);
