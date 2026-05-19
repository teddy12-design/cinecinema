const low  = require('lowdb');
const FileSync = require('lowdb/adapters/FileSync');
const path = require('path');

const adapter = new FileSync(path.join(__dirname, '../data/db.json'));
const db = low(adapter);

// Set defaults
db.defaults({
  users: [],
  movies: [],
  bookings: []
}).write();

module.exports = db;
